const { getAuthToken } = require("../controller/auth_controller");
const {
  payingCommisionToTrustopay,
  payoutCommisionFromTrustopay,
} = require("../helpers/commission");
// const { convertRupeesToPaise } = require("../helpers/ConvertCurrency");
const axios = require("axios");
const { validationResult, body } = require("express-validator");
const { Users } = require("../model/UserSchema");
const { Contract } = require("../model/ContractSchema");
const { AdminContractPayoutApproval } = require("../model/AdminContractPayout");
const { Connection, Disconnection } = require("../database/connect");
const { Connect } = require("twilio/lib/twiml/VoiceResponse");
const URL = process.env.MONGO_CONN;

const API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE =
  process.env.API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE;

// Function to send UPI payment request
const sendUPIPaymentRequestOfSubspace = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.contract_id;

  const { phone, email, vpa, pan, purpose, metadata } = req.body;

  metadata.contract_id = contract_id;
  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    let payment_object_update = {};

    try {
      Connection(URL);
      const { project_amount } = await Contract.findById({ _id: contract_id });
      const new_amount_after_trustopay_commision =
        payingCommisionToTrustopay(project_amount);
      console.log("amt after commision", new_amount_after_trustopay_commision);

      const payload = {
        phone,
        email,
        vpa,
        pan,
        purpose,
        amount: new_amount_after_trustopay_commision,
        metadata,
      };
      const get_auth_token_of_subspace = await getAuthToken();
      console.log(payload);
      const headers = {
        Authorization: `Bearer ${get_auth_token_of_subspace}`,
        "Content-Type": "application/json",
      };

      const response = await axios.post(
        API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE,
        payload,
        { headers }
      );
      // if(response.response.status === 400){
      //     return res.status(400).json({
      //         status:400,
      //         message:response.data.message
      //     })
      // }
      console.log(response?.data);
      console.log("Payment request sent successfully:", response?.data);

      if (response?.status === 200) {
        payment_object_update.payment_id = response.data.paymentId;
        payment_object_update.payment_done_status = false;

        const payment_id_store = await Contract.findByIdAndUpdate(
          { _id: contract_id },
          { $push: { payments_to_trustopay: payment_object_update } },
          { new: true }
        );

        // console.log("",payment_id_store);
        return res.status(200).json({
          status: 200,
          success: true,
          message: `UPI-Payment request send successfully`,
          data: response.data,
        });
      }
      // return response.data; // Optionally return the response data
    } catch (error) {
      if (error.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        console.error("Error response data:", error.response.data);
        console.error("Error response status:", error.response.status);
        console.error("Error response headers:", error.response.headers);
        let status_code, error_message;
        // Handle specific status codes
        switch (error.response.status) {
          case 400:
            // Bad Request
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Bad Request: ", error.response.data.message);

            break;
          case 401:
            // Unauthorized
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Unauthorized: ", error.response.data.message);
            break;
          case 403:
            // Forbidden
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Forbidden: ", error.response.data.message);
            break;
          case 404:
            // Not Found
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Not Found: ", error.response.data.message);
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
            console.error("An error occurred: ", error.response.data.message);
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
  }
};
const checkUPIPaymentStatus = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.contract_id;
  const payment_id = req.body.payment_id;
  const pay_status = true;
  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      Connection(URL);
      const { payments_to_trustopay } = await Contract.findById({
        _id: contract_id,
      });
      // const  = payment_id_from_contract;
      const payment_id_found = payments_to_trustopay.find(
        (payment) => payment?.payment_id === payment_id
      );

      if (
        payment_id_found !== undefined &&
        payment_id_found?.payment_id === payment_id
      ) {
        const payload = {
          paymentId: payment_id,
        };
        const get_auth_token_of_subspace = await getAuthToken();

        const headers = {
          Authorization: `Bearer ${get_auth_token_of_subspace}`,
          "Content-Type": "application/json",
        };

        const response = await axios.post(
          API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE,
          payload,
          { headers }
        );

        console.log("axios response status-->", response?.status);
        if (response?.status === 200 && response?.data.status === "SUCCESS") {
          console.log("Payment made successfully:");

          const update_contract_payments_status = await Contract.updateOne(
            {
              _id: contract_id,
              payments_to_trustopay: { $elemMatch: { payment_id } },
            },
            {
              $set: {
                "payments_to_trustopay.$.payment_done_status": pay_status,
                "project_milestone_timeline.payment_made_to_trustopay":
                  pay_status,
                "project_milestone_timeline.seller_started_working": true,
              },
            },
            { new: true }
          );

          // console.log(update_contract_payments_status);
          return res.status(200).json({
            status: 200,
            success: true,
            message: `Payment Successfull :)`,
            data: response.data,
          });
          // console.log(update_contract_payments_status);
        } else {
          console.log("payment is pending :(");
          return res.status(200).json({
            status: 200,
            success: "PENDING",
            message:
              "Your payment is currently pending. Please complete the payment process at your earliest convenience. Thank you!",
            data: response.data,
          });
        }
      } else {
        return res.status(404).json({
          status: 404,
          success: false,
          message: `No payment record was found for the provided contract ID. Please verify the contract ID and try again. If you need assistance, feel free to reach out :).`,
        });
      }
    } catch (error) {
      if (error.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        console.error("Error response data:", error.response.data);
        console.error("Error response status:", error.response.status);
        console.error("Error response headers:", error.response.headers);
        let status_code, error_message;
        // Handle specific status codes
        switch (error.response.status) {
          case 400:
            // Bad Request
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Bad Request: ", error.response.data.message);

            break;
          case 401:
            // Unauthorized
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Unauthorized: ", error.response.data.message);
            break;
          case 403:
            // Forbidden
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Forbidden: ", error.response.data.message);
            break;
          case 404:
            // Not Found
            status_code = error.response.status;
            error_message = error.response.data.message;
            console.error("Not Found: ", error.response.data.message);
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
            console.error("An error occurred: ", error.response.data.message);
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
  }
};
const sendBankPayoutRequest = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.contract_id;
  const {
    phone,
    email,
    bankAccountNumber,
    bankIFSC,
    pan,
    purpose,
    amount,
    metadata,
  } = req.body;

  const pay_status = true;
  metadata.contract_id = contract_id;
  const new_amount_after_trustopay_commision =
    payoutCommisionFromTrustopay(amount);

  // console.log(new_amount_after_trustopay_commision);
  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    Connection(URL);
    const contract_details = await Contract.findById(contract_id);
    const {
      project_milestone_timeline: { payment_released, buyer_confirms_delivery },
    } = contract_details;
    // console.log(
    //   "contract-details",
    //   contract_details,
    //   payment_released,
    //   buyer_confirms_delivery
    // );
    // Check the conditions and execute the corresponding actions
    if (!buyer_confirms_delivery) {
      console.log("First complete the task");
      res.status(400).json({
        status: 400,
        success: false,
        message:
          "first complete the buyer confirm delivery task , no payment is processing for now :(",
      });
    } else if (buyer_confirms_delivery && !payment_released) {
      try {
        const payload = {
          phone,
          email,
          bankAccountNumber,
          bankIFSC,
          pan,
          purpose,
          amount: new_amount_after_trustopay_commision,
          metadata,
        };
        const get_auth_token_of_subspace = await getAuthToken();
        console.log(payload);
        const headers = {
          Authorization: `Bearer ${get_auth_token_of_subspace}`,
          "Content-Type": "application/json",
        };

        const response = await axios.post(
          API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE,
          payload,
          { headers }
        );

        console.log(response?.data);
        console.log("Payment request sent successfully:", response?.data);

        if (response?.status === 200) {
          await Contract.findByIdAndUpdate(
            { _id: contract_id },
            {
              $set: {
                "project_milestone_timeline.payment_released": pay_status,
              },
            }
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
          console.error("Error response data:", error.response.data);
          console.error("Error response status:", error.response.status);
          console.error("Error response headers:", error.response.headers);
          let status_code, error_message;
          // Handle specific status codes
          switch (error.response.status) {
            case 400:
              // Bad Request
              status_code = error.response.status;
              error_message = error.response.data.message;
              console.error("Bad Request: ", error.response.data.message);

              break;
            case 401:
              // Unauthorized
              status_code = error.response.status;
              error_message = error.response.data.message;
              console.error("Unauthorized: ", error.response.data.message);
              break;
            case 403:
              // Forbidden
              status_code = error.response.status;
              error_message = error.response.data.message;
              console.error("Forbidden: ", error.response.data.message);
              break;
            case 404:
              // Not Found
              status_code = error.response.status;
              error_message = error.response.data.message;
              console.error("Not Found: ", error.response.data.message);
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
              console.error("An error occurred: ", error.response.data.message);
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
    } else if (buyer_confirms_delivery && payment_released) {
      console.log("Payment already made");
      res.status(400).json({
        status: 400,
        success: false,
        message:
          "It looks like the payment has already been processed. No further action is needed. Thank you!",
      });
    }
  }
};
const updatePayoutRequestFromUser = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.contract_id;
  const bank_id = req.body.bank_id;
  const user_id = req.body.user_id;
  // console.log(new_amount_after_trustopay_commision);
  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      Connection(URL);

      const fetch_contract_details = await Contract.findById({
        _id: contract_id,
      });
      console.log(fetch_contract_details);
      if (fetch_contract_details) {
        const {
          project_milestone_timeline: {
            payment_released,
            buyer_confirms_delivery,
          },
          payout_request,
        } = fetch_contract_details;

        if (!payout_request) {
          if (!buyer_confirms_delivery) {
            console.log("First complete the task");
            res.status(400).json({
              status: 400,
              success: false,
              message:
                "first complete the buyer confirm delivery task , no payment is processing for now :(",
            });
          } else if (buyer_confirms_delivery && !payment_released) {
            const update_payout_request = await Contract.findByIdAndUpdate(
              { _id: contract_id },
              { $set: { payout_request: true } },
              { new: true }
            );
            console.log(
              "payout request is triggered from admin level",
              update_payout_request
            );
            // const send_to_admin_for_approval  = await AdminContractPayoutApproval.in({
            // })
            const {
              contract_unique_id,
              trade_type,
              services,
              project_name,
              project_amount,
              project_description,
              project_deadline,
              sender,
              receiver,
              buyer,
              seller,
              contract_acceptance_status,
              project_completed_status,
              project_milestone_timeline,
              contract_created,
              new_project_notify,
              map_data,
              payments_to_trustopay,
              payout_request,
              payout_id_details,
            } = update_payout_request;
            let update_payout_id_details = {
              bank_id,
              user_id,
            };

            const existing_document = await AdminContractPayoutApproval.findOne(
              {
                contract_unique_id: contract_unique_id,
              }
            );
            if (existing_document) {
              // Handle duplicate here, e.g., throw an error or update the existing document
              // throw new Error("Duplicate contract_unique_id found");
              res.status(400).json({
                status: 400,
                success: false,
                message:
                  "Payout-request is already been send to admin-level with repsect to contract-id, no further action required :)",
              });
            } else {
              const send_to_admin_for_approval =
                new AdminContractPayoutApproval({
                  contract_unique_id,
                  contract_id,
                  trade_type,
                  services,
                  project_name,
                  project_amount,
                  project_description,
                  project_deadline,
                  sender,
                  receiver,
                  buyer,
                  seller,
                  contract_acceptance_status,
                  project_completed_status,
                  project_milestone_timeline,
                  contract_created,
                  new_project_notify,
                  map_data,
                  payments_to_trustopay,
                  payout_request,
                  payout_id_details: update_payout_id_details,
                });
              send_to_admin_for_approval.save();
              res.status(200).json({
                status: 200,
                success: true,
                message:
                  "payout request has been send to admin level for approval, ur payment will credited in 24 hr",
              });
            }
          } else if (buyer_confirms_delivery && payment_released) {
            console.log("Payment already made");
            res.status(400).json({
              status: 400,
              success: false,
              message:
                "It looks like the payment has already been processed. No further action is needed. Thank you!",
            });
          }
        } else {
          res.status(409).json({
            status: 409,
            success: false,
            message:
              "payout-request already been to send to admin level for approval , thank you:)",
          });
        }
      } else {
        res.status(404).json({
          status: 404,
          success: false,
          message: "No contract is exist or not found :(",
        });
      }
    } catch (err) {
      console.log("err in catch->", err);
      res.status(400).json({
        status: 400,
        success: false,
        err: err.message,
      });
    }
  }
};
const webCallBackHook = async (req, res) => {
  console.log("req payload", res);
  console.log("res-status", res);
};
const updateStatusOfPayout = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.contract_id;
  const user_id = req.body.user_id;
  const bank_id = req.body.bank_id;
  // console.log(new_amount_after_trustopay_commision);
  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      Connection(URL);
      const update_payout_request = await Contract.findByIdAndUpdate(
        { _id: contract_id },
        { $set: { payout_request: true } },
        { new: true }
      );
      console.log(update_payout_request);
      // const send_to_admin_for_approval  = await AdminContractPayoutApproval.in({
      // })
      const {
        contract_unique_id,
        trade_type,
        services,
        project_name,
        project_description,
        project_deadline,
        sender,
        receiver,
        buyer,
        seller,
        contract_acceptance_status,
        project_completed_status,
        project_milestone_timeline,
        contract_created,
        new_project_notify,
        map_data,
        payments_to_trustopay,
        payout_request,
      } = update_payout_request;
      const send_to_admin_for_approval = new AdminContractPayoutApproval({
        contract_unique_id,
        trade_type,
        services,
        project_name,
        project_description,
        project_deadline,
        sender,
        receiver,
        buyer,
        seller,
        contract_acceptance_status,
        project_completed_status,
        project_milestone_timeline,
        contract_created,
        new_project_notify,
        map_data,
        payments_to_trustopay,
        payout_request,
      });
      send_to_admin_for_approval.save();
    } catch (err) {
      console.log(err);
      res.status(400).json({
        status: 400,
        success: false,
        err: err.message,
      });
    }
  }
};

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
                        await Contract.findByIdAndUpdate(
                          { _id: contract_id },
                          {
                            $set: {
                              "project_milestone_timeline.payment_released":
                                pay_status,
                            },
                          }
                        );
                        await AdminContractPayoutApproval.findByIdAndUpdate(
                          { _id: admin_contract_payout_id },
                          {
                            $set: {
                              "project_milestone_timeline.payment_released":
                                pay_status,
                            },
                          }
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

module.exports = {
  sendUPIPaymentRequestOfSubspace,
  sendBankPayoutRequest,
  webCallBackHook,
  checkUPIPaymentStatus,
  updatePayoutRequestFromUser,
  updateStatusOfPayout,
  paymentFromAdminToUserForPayout,
};
