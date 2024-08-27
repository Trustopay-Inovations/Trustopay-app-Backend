const { Users } = require("../model/UserSchema");
const { Contract } = require("../model/ContractSchema");
const { AdminContractPayoutApproval } = require("../model/AdminContractPayout");
const { Connection, Disconnection } = require("../database/connect");
const axios = require("axios");
const { validationResult, body } = require("express-validator");
const { getAuthToken } = require("../controller/auth_controller");
const {
  payingCommisionToTrustopay,
  payoutCommisionFromTrustopay,
} = require("../helpers/commission");
const URL = process.env.MONGO_CONN;
const API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE =
  process.env.API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE;


  const paymentFromAdminToUserForPayout = async (req, res) => {
    const errors = validationResult(req);
    const admin_contract_payout_id = req.params.admin_payout_id;
    const payment_approval = req.body.payment_approval;
  
    if (!errors.isEmpty()) {
      res.status(400).json({
        status: 400,
        message: "Something went wrong!",
        error: errors,
      });
    } else {
      try {
        Connection(URL);
  
        const fetch_contract_from_admin =
          await AdminContractPayoutApproval.findOne({
            _id: admin_contract_payout_id,
          });
  
        if (fetch_contract_from_admin) {
          console.log("fetch contract from admin",fetch_contract_from_admin);
          const {
            contract_unique_id,
            contract_id,
            project_amount,
            project_name,
            receiver,
            payout_id_details: { bank_id, user_id },
            project_milestone_timeline
          } = fetch_contract_from_admin;
          // console.log("bank",project_milestone_timeline.payment_released);
          if(project_milestone_timeline.payment_released){
            res.status(400).json({
              status: 400,
              success: false,
              message:
                "Already Payment is released, wait for while to credit into the account or contact customer care :(",
            });
          }else{
            if (bank_id && user_id) {
              const fetch_user_data = await Users.findById({ _id: user_id });
              if (fetch_user_data) {
                // console.log(user_data);
                const {
                  email,
                  phone,
                  user_confidential_data: { bank_data },
                } = fetch_user_data;
                // console.log(bank_data);
                const bank_data_details = bank_data.find(
                  (bank) => bank.bank_unique_id === bank_id
                );
                // console.log(return_bank_data);
                if (bank_data_details) {
                  switch (payment_approval) {
                    case "ACCEPTED":
                      {
                      const new_amount_after_trustopay_commision =
                        payoutCommisionFromTrustopay(project_amount);
                      const pay_status = true;  
    
                      try {
                        const payload = {
                          phone,
                          email,
                          bankAccountNumber:bank_data_details.bank_account_number,
                          bankIFSC:bank_data_details.bank_ifsc_number,
                          pan:"ABCDE1234F",
                          purpose:"Payment from trustopay",
                          amount: -new_amount_after_trustopay_commision,
                          metadata: {
                            contract_id: contract_id,
                            contract_unique_id: contract_unique_id,
                            admin_contract_id: admin_contract_payout_id,
                          },
                        };
                        const get_auth_token_of_subspace = await getAuthToken();
                        console.log("payload for doing axios request->",payload);
                        const headers = {
                          Authorization: `Bearer ${get_auth_token_of_subspace}`,
                          "Content-Type": "application/json",
                        };
                        // console.log("headers-->", headers);
                        const response = await axios.post(
                          API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE,
                          payload,
                          { headers }
                        );
    
                        console.log("Payment request sent successfully:", response?.data);
    
                        if (response?.status === 200) {
                          let transaction_record_pay_out = {
                            // payment_id:payment_object_update.payment_id,
                            paid_status:pay_status,
                            transaction_amount:new_amount_after_trustopay_commision,
                            meta_data:{
                              transaction_timing:new Date(Date.now()),
                              transaction_bank_account: bank_data_details.bank_account_number,
                              contract_id:contract_id,
                              project_name:project_name
                  
                            }
                          };
                          await Contract.findByIdAndUpdate(
                            { _id: contract_id },
                            {
                              $set: {
                                "project_milestone_timeline.payment_released":
                                  pay_status,
                                 "project_completed_status":pay_status 
                              },
                            }
                          );
                          await AdminContractPayoutApproval.findByIdAndUpdate(
                            { _id: admin_contract_payout_id },
                            {
                              $set: {
                                "project_milestone_timeline.payment_released":
                                  pay_status,
                                 "project_completed_status":pay_status 
                              },
                            }
                          );
                          await Users.findByIdAndUpdate(
                            {_id:receiver},
                            { $push : { "transactions_record.pay_out_transaction_record":transaction_record_pay_out }},
                            { new : true}
                          );
                          return res.status(200).json({
                            status: 200,
                            success: true,
                            message: `Payment released successfully :)`,
                            data: response.data,
                          });
                        }
                      } catch (error) {
                        if (error.response) {
                          // The request was made and the server responded with a status code
                          // that falls out of the range of 2xx
                          console.error(
                            "Error response data:",
                            error.response.data
                          );
                          console.error(
                            "Error response status:",
                            error.response.status
                          );
                          console.error(
                            "Error response headers:",
                            error.response.headers
                          );
                          let status_code, error_message;
                          // Handle specific status codes
                          switch (error.response.status) {
                            case 400:
                              // Bad Request
                              status_code = error.response.status;
                              error_message = error.response.data.message;
                              console.error(
                                "Bad Request: ",
                                error.response.data.message
                              );
    
                              break;
                            case 401:
                              // Unauthorized
                              status_code = error.response.status;
                              error_message = error.response.data.message;
                              console.error(
                                "Unauthorized: ",
                                error.response.data.message
                              );
                              break;
                            case 403:
                              // Forbidden
                              status_code = error.response.status;
                              error_message = error.response.data.message;
                              console.error(
                                "Forbidden: ",
                                error.response.data.message
                              );
                              break;
                            case 404:
                              // Not Found
                              status_code = error.response.status;
                              error_message = error.response.data.message;
                              console.error(
                                "Not Found: ",
                                error.response.data.message
                              );
                              break;
                            case 500:
                              // Internal Server Error
                              status_code = error.response.status;
                              error_message = error.response.data.message;
                              console.error(
                                "Internal Server Error: ",
                                error.response.data.message
                              );
                              break;
                            default:
                              status_code = error.response.status;
                              error_message = error.response.data.message;
                              console.error(
                                "An error occurred: ",
                                error.response.data.message
                              );
                              break;
                          }
                          res.status(error.response.status).json({
                            status: status_code,
                            success: false,
                            message: error_message || "An error occurred",
                          });
                        } else if (error.request) {
                          // The request was made but no response was received
                          console.error("No response received:", error.request);
                          res.status(400).json({
                            status: 400,
                            success: false,
                            message: error.request,
                          });
                        } else {
                          // Something happened in setting up the request that triggered an Error
                          console.error("Error:", error.message);
                          res.status(400).json({
                            status: 400,
                            success: false,
                            message: error.message,
                          });
                        }
                      }
                     
                      break;
                    }
                    case "DECLINED":{
                      res.status(400).json({
                        status: 400,
                        success: false,
                        message: "Payment is being declined from admin level :(",
                      });
                      break;
                    }
                    default:
                      res.status(400).json({
                        status: 400,
                        success: false,
                        message: "No action is selected from request :(",
                      });
                  }
                } else {
                  res.status(400).json({
                    status: 400,
                    success: false,
                    message:
                      "no-bank-account is found or exist with this given contract or user id",
                  });
                }
              } else {
                res.status(404).json({
                  status: 404,
                  success: false,
                  message: "no user found from the admin detail document wrt to id",
                });
              }
            } else {
              res.status(400).json({
                status: 404,
                success: false,
                message:
                  "no bank-id or user-id is founded in the given Admin-contract-id-payout document",
              });
            }
         
          }
        } else {
          res.status(404).json({
            status: 404,
            success: false,
            message:
              "No contract details is exist or not found from admin-details-document :(",
          });
        }
      } catch (error) {
        console.log("error in catch->", error);
        res.status(400).json({
          status: 400,
          success: false,
          error: `${error.message}`,
        });
      }
    }
  };
  
module.exports ={
    paymentFromAdminToUserForPayout,
}  
