const { Users } = require("../model/user.model");
const { Contract } = require("../model/contract.model");
const { AdminContractPayoutApproval } = require("../model/admin.model");
const { Disconnection } = require("../database/connect");
const axios = require("axios");
const { validationResult, body } = require("express-validator");
const { getAuthToken } = require("../controller/auth_controller");
const {
  payingCommisionToTrustopay,
  payoutCommisionFromTrustopay,
} = require("../helpers/commission");
const { sendNotificationFromFirebase } = require("./notification_controller");
const URL = process.env.MONGO_CONN;
const API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE =
  process.env.API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE;
const ADMIN_PAN_ID = process.env.ADMIN_PAN_ID;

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
      const fetch_contract_from_admin =
        await AdminContractPayoutApproval.findOne({
          _id: admin_contract_payout_id,
        });

      if (fetch_contract_from_admin) {
        console.log("fetch contract from admin", fetch_contract_from_admin);
        const {
          contract_unique_id,
          contract_id,
          project_amount,
          project_name,
          sender,
          receiver,
          payout_id_details: { bank_id, user_id },
          project_milestone_timeline,
        } = fetch_contract_from_admin;
        // console.log("bank",project_milestone_timeline.payment_released);
        if (project_milestone_timeline.payment_released) {
          res.status(400).json({
            status: 400,
            success: false,
            message:
              "Already Payment is released, wait for while to credit into the account or contact customer care :(",
          });
        } else {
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
                  case "ACCEPTED": {
                    const new_amount_after_trustopay_commision =
                      payoutCommisionFromTrustopay(project_amount);
                    const pay_status = true;

                    try {
                      const payload = {
                        phone,
                        email,
                        bankAccountNumber:
                          bank_data_details.bank_account_number,
                        bankIFSC: bank_data_details.bank_ifsc_number,
                        pan: ADMIN_PAN_ID,
                        purpose: "Payment from trustopay",
                        amount: -new_amount_after_trustopay_commision,
                        metadata: {
                          contract_id: contract_id,
                          contract_unique_id: contract_unique_id,
                          admin_contract_id: admin_contract_payout_id,
                        },
                      };
                      const get_auth_token_of_subspace = await getAuthToken();
                      console.log("payload for doing axios request->", payload);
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

                      console.log(
                        "Payment request sent successfully:",
                        response?.data
                      );

                      if (response?.status === 200) {
                        let transaction_record_pay_out = {
                          // payment_id:payment_object_update.payment_id,
                          paid_status: pay_status,
                          transaction_amount:
                            new_amount_after_trustopay_commision,
                          meta_data: {
                            transaction_timing: new Date(Date.now()),
                            transaction_bank_account:
                              bank_data_details.bank_account_number,
                            contract_id: contract_id,
                            project_name: project_name,
                          },
                        };
                        await Contract.findByIdAndUpdate(
                          { _id: contract_id },
                          {
                            $set: {
                              "project_milestone_timeline.payment_released":
                                pay_status,
                              project_completed_status: pay_status,
                            },
                          }
                        );
                        await AdminContractPayoutApproval.findByIdAndUpdate(
                          { _id: admin_contract_payout_id },
                          {
                            $set: {
                              "project_milestone_timeline.payment_released":
                                pay_status,
                              project_completed_status: pay_status,
                            },
                          }
                        );
                        await Users.findByIdAndUpdate(
                          { _id: receiver },
                          {
                            $push: {
                              "transactions_record.pay_out_transaction_record":
                                transaction_record_pay_out,
                            },
                          },
                          { new: true }
                        );
                        const receiver_data = await Users.findById({
                          _id: receiver,
                        });
                        const sender_data = await Users.findById({
                          _id: sender,
                        });
                        const seller_data = await Users.findById({
                          _id: seller,
                        });
                        //firebase-notification
                        if (sender_data || receiver_data || seller_data) {
                          const {
                            fcm_token: sender_token,
                            username: sender_username,
                          } = sender_data;
                          const {
                            fcm_token: receiver_token,
                            username: receiver_username,
                          } = receiver_data;
                          const {
                            fcm_token: seller_token,
                            username: seller_username,
                          } = seller_data;

                          if (sender_token || receiver_token || seller_token) {
                            // console.log("pres pres");
                            let firebase_data = {
                              screenId: contract_id,
                              screen: "ContractScreen",
                            };
                            // Notification messages
                            const project_complete_congrats_message = `Congratulations! on completing Project on trustopay`;
                            const seller_message = `You have successfully received your payment for "${project_name}" in your bank account.`;

                            // Send notifications
                            const response_from_firebase = await Promise.all([
                              sendNotificationFromFirebase(
                                sender_token,
                                project_name,
                                project_complete_congrats_message,
                                firebase_data
                              ),
                              sendNotificationFromFirebase(
                                receiver_token,
                                project_name,
                                project_complete_congrats_message,
                                firebase_data
                              ),
                            ]);
                            const response_from_firebase_for_seller =
                              await sendNotificationFromFirebase(
                                seller_token,
                                project_name,
                                seller_message,
                                firebase_data
                              );
                          }
                        }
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
                  case "DECLINED": {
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
                message:
                  "no user found from the admin detail document wrt to id",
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

//CRUD's of Admin-Contracts
const fetchContractsFromAdmin = async (req, res) => {
  const contract_unique_id = req.query.contract_unique_id;
  const admin_contract_id = req.params.admin_contract_id;
  let query = {}; // Initialize an empty query object

  if (admin_contract_id) {
    // Prioritize contract ID if provided (specific document retrieval)
    query._id = admin_contract_id;
  } else if (contract_unique_id) {
    // Filter by co if car ID is not provided
    query.contract_unique_id = contract_unique_id;
  }

  try {
    const admin_contract_data = await AdminContractPayoutApproval.find(query);
    if (!admin_contract_data.length && !admin_contract_id) {
      // Handle case where no cars are found and no ID was provided (return all cars)
      return res.status(200).json({
        status: 200,
        contracts: [],
        message:
          "No contracts found. Please refine your search or use the /fetch-all-admin-contracts endpoint to get all contracts from Admin level.",
      });
    }
    // res.status(200).send({ status: 200, admin_contract_data, message: "Car Fetched Successfully :)" });
    res.status(200).json({
      status: 200,
      admin_contract_data,
      message: admin_contract_id
        ? `Contract with respect to ID ${admin_contract_id} fetched successfully :)`
        : contract_unique_id
        ? `Contracts of ${contract_unique_id} fetched successfully :)`
        : "All Contracts from Admin level fetched successfully :)",
    });
  } catch (error) {
    console.log("Error in catch block-->", error.message);
    res
      .status(400)
      .send({ status: 400, success: false, error: `${error.message}` });
  }
};
const createContractFromAdmin = async (req, res) => {
  const contract_from_admin = req.body;
  try {
    const new_admin_contract_data = new AdminContractPayoutApproval(
      contract_from_admin
    );
    console.log(
      "New contracts created from admin level-->",
      new_admin_contract_data
    );
    await new_admin_contract_data.save();
    // await Dis
    res.status(201).send({
      status: 201,
      new_admin_contract_data,
      message: "contracts generated successfully from Admin level :)",
    });
  } catch (error) {
    console.log("contract generation error in catch block-->", error.message);
    res
      .status(400)
      .send({ status: 400, success: false, error: `${error.message}` });
  }
};
const updateContractFromAdmin = async (req, res) => {
  const _id = req.query.admin_contract_id;
  try {
    const updated_contract_from_admin =
      await AdminContractPayoutApproval.findByIdAndUpdate(_id, req.body, {
        new: true,
      });
    console.log(
      "Contracts updated successfully-->",
      updated_contract_from_admin
    );
    // await Dis
    res.status(201).json({
      status: 201,
      data: updated_contract_from_admin,
      message: "Contract updated successfully from Admin level:)",
    });
  } catch (err) {
    console.log("Error in catch block-->", err);
    res.status(400).json({
      error: `${err.message} :(`,
    });
  }
};
const deleteContractFromAdmin = async (req, res) => {
  const _id = req.query.admin_contract_id;
  try {
    const deleted_contract_from_admin =
      await AdminContractPayoutApproval.findByIdAndDelete(_id);
    // await Dis
    if (deleted_contract_from_admin !== null) {
      console.log(
        "Contract deleted successfully from admin level-->",
        deleted_contract_from_admin
      );
      res.status(200).json({
        status: 200,
        deleted_data: deleted_contract_from_admin,
        message: "Contract deleted successfully from Admin level :)",
      });
    } else {
      console.log("Car not exist-->", deleted_contract_from_admin);
      res.status(404).json({
        status: 404,
        deleted_data: deleted_contract_from_admin,
        message: "Contract not exist",
      });
    }
  } catch (err) {
    console.log("Error in catch block-->", err);
    res.status(400).json({
      status: 400,
      success: false,
      error: `${err.message} :(`,
    });
  }
};
module.exports = {
  paymentFromAdminToUserForPayout,
  fetchContractsFromAdmin,
  createContractFromAdmin,
  updateContractFromAdmin,
  deleteContractFromAdmin,
};
