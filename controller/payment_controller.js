const { getAuthToken } = require("../controller/auth_controller");
const {
  payingCommisionToTrustopay,
  payoutCommisionFromTrustopay,
} = require("../helpers/commission");
// const { convertRupeesToPaise } = require("../helpers/ConvertCurrency");
const axios = require("axios");
const { validationResult, body } = require("express-validator");
const { Users } = require("../model/user.model");
const { Contract } = require("../model/contract.model");
const { AdminContractPayoutApproval } = require("../model/admin.model");
const { Connection } = require("../database/connect");
const mongoose = require("mongoose");
const { Notification } = require("../model/notification.model");
const URL = process.env.MONGO_CONN;
const ADMIN_APPROVAL = process.env.ADMIN_APPROVAL;
const ADMIN_PAYMENT_APPROVAL = process.env.ADMIN_PAYMENT_APPROVAL;

const API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE =
  process.env.API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE;
const API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE =
  process.env.API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE;
const API_URL_FOR_PAYMENT_REQUEST_INTENT_OF_SUBSPACE =
  process.env.API_URL_FOR_PAYMENT_REQUEST_INTENT_OF_SUBSPACE;

const { extractUserIdAfterToken } = require("../middleware/config");
const { sendNotificationFromFirebase } = require("./notification_controller");

// Function to send UPI payment request
const sendUPIPaymentRequestIntentOfSubspace = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.contract_id;

  console.log(
    "sending intent based payment request to subspace for contract id" +
      contract_id +
      " and user id " +
      req.user.id
  );

  // Validate contract_id
  if (!contract_id || !mongoose.Types.ObjectId.isValid(contract_id)) {
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Invalid contract ID format",
    });
  }

  const { phone, email, pan, purpose, metadata } = req.body;
  metadata.contract_id = contract_id;

  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  }

  let payment_object_update = {};

  try {
    Connection(URL);

    // Use lean() for better performance when you only need the data
    const contract = await Contract.findById(contract_id).lean();

    if (!contract) {
      return res.status(404).json({
        status: 404,
        success: false,
        message: "Contract not found",
      });
    }

    const { project_amount, buyer, project_name } = contract;

    // Validate buyer exists
    if (!buyer || !mongoose.Types.ObjectId.isValid(buyer)) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid buyer ID in contract",
      });
    }

    const new_amount_after_trustopay_commision =
      payingCommisionToTrustopay(project_amount);

    const payload = {
      phone,
      email,
      pan,
      purpose,
      amount: new_amount_after_trustopay_commision,
      metadata,
    };
    const get_auth_token_of_subspace = await getAuthToken();
    // console.log(payload);
    const headers = {
      Authorization: `Bearer ${get_auth_token_of_subspace}`,
      "Content-Type": "application/json",
    };

    const response = await axios.post(
      API_URL_FOR_PAYMENT_REQUEST_INTENT_OF_SUBSPACE,
      payload,
      { headers }
    );

    console.log("Payment request sent successfully:");

    const istTime = new Date().toLocaleString("en-US", {
      timeZone: "Asia/Kolkata",
      hour12: false,
    });
    if (response?.status === 200) {
      payment_object_update.payment_id = response.data.paymentId;
      payment_object_update.payment_done_status = false;

      let transaction_record_pay_in = {
        payment_id: payment_object_update.payment_id,
        paid_status: payment_object_update.payment_done_status,
        transaction_amount: new_amount_after_trustopay_commision,
        meta_data: {
          transaction_timing: new Date(istTime),
          contract_id: contract_id,
          project_name: project_name,
        },
      };

      const [payment_id_store, update_user_transaction] = await Promise.all([
        Contract.findByIdAndUpdate(
          contract_id,
          { $push: { payments_to_trustopay: payment_object_update } },
          { new: true }
        ),
        Users.findByIdAndUpdate(
          buyer,
          {
            $push: {
              "transactions_record.pay_in_transaction_record":
                transaction_record_pay_in,
            },
          },
          { new: true }
        ),
      ]);

      if (!update_user_transaction) {
        return res.status(404).json({
          status: 404,
          success: false,
          message: "Buyer not found",
        });
      }

      return res.status(200).json({
        status: 200,
        success: true,
        message: `UPI-Payment request Intently sent successfully`,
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
          console.error("Internal Server Error: ", error.response.data.message);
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
};
const sendUPIPaymentRequestOfSubspace = async (req, res) => {
  const errors = validationResult(req);
  const contract_id = req.params.contract_id;

  const { phone, email, vpa, pan, purpose, metadata } = req.body;

  console.log(
    "sending payment request to subspace for contract id" +
      contract_id +
      " and user id " +
      req.user.id
  );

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
      const { project_amount, buyer, project_name } = await Contract.findById({
        _id: contract_id,
      });
      const new_amount_after_trustopay_commision =
        payingCommisionToTrustopay(project_amount);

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

      const headers = {
        Authorization: `Bearer ${get_auth_token_of_subspace}`,
        "Content-Type": "application/json",
      };

      const response = await axios.post(
        API_URL_FOR_PAYMENT_REQUEST_OF_SUBSPACE,
        payload,
        { headers }
      );

      console.log("Payment request sent successfully");
      const istTime = new Date().toLocaleString("en-US", {
        timeZone: "Asia/Kolkata",
        hour12: false,
      });
      if (response?.status === 200) {
        payment_object_update.payment_id = response.data.paymentId;
        payment_object_update.payment_done_status = false;

        let transaction_record_pay_in = {
          payment_id: payment_object_update.payment_id,
          paid_status: payment_object_update.payment_done_status,
          transaction_amount: new_amount_after_trustopay_commision,
          meta_data: {
            transaction_timing: new Date(istTime),
            transaction_vpa_id: vpa,
            contract_id: contract_id,
            project_name: project_name,
          },
        };

        const payment_id_store = await Contract.findByIdAndUpdate(
          { _id: contract_id },
          { $push: { payments_to_trustopay: payment_object_update } },
          { new: true }
        );

        const update_user_transaction = await Users.findByIdAndUpdate(
          { _id: buyer },
          {
            $push: {
              "transactions_record.pay_in_transaction_record":
                transaction_record_pay_in,
            },
          },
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
  const user_id_from_token = extractUserIdAfterToken(req, res);
  console.log(user_id_from_token);

  if (user_id_from_token === user_id) {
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
        console.log("fetched contract details-->", fetch_contract_details);
        if (fetch_contract_details) {
          const {
            contract_unique_id,
            trade_type,
            services,
            project_amount,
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
            payout_id_details: update_payout_id_details,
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
              const update_payout_request = await Contract.findOneAndUpdate(
                { _id: contract_id },
                { $set: { payout_request: true } },
                { new: true }
              );
              // console.log("here2");
              console.log(
                "payout request is triggered on admin level",
                update_payout_request
              );
              // const send_to_admin_for_approval  = await AdminContractPayoutApproval.in({
              // });

              if (ADMIN_APPROVAL) {
                if (payment_released) {
                  res.status(400).json({
                    status: 400,
                    success: false,
                    message:
                      "Already Payment is released, wait for while to credit into the account or contact customer care :(",
                  });
                } else {
                  if (bank_id && user_id) {
                    const fetch_user_data = await Users.findById({
                      _id: user_id,
                    });
                    console.log("fetched user data-->", fetch_user_data);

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
                        switch (ADMIN_PAYMENT_APPROVAL) {
                          case "ACCEPTED": {
                            const new_amount_after_trustopay_commision =
                              payoutCommisionFromTrustopay(project_amount);
                            const pay_status = true;

                            const send_to_admin_for_cc =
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
                            const { _id: admin_contract_payout_id } =
                              await send_to_admin_for_cc.save();
                            console.log(
                              "Admin contract saved in db",
                              admin_contract_payout_id
                            );

                            try {
                              const payload = {
                                phone,
                                email,
                                bankAccountNumber:
                                  bank_data_details.bank_account_number,
                                bankIFSC: bank_data_details.bank_ifsc_number,
                                pan: "ABCDE1234F",
                                purpose: "Payment from trustopay",
                                amount: -new_amount_after_trustopay_commision,
                                metadata: {
                                  contract_id: contract_id,
                                  contract_unique_id: contract_unique_id,
                                  admin_contract_id: admin_contract_payout_id,
                                },
                              };
                              const get_auth_token_of_subspace =
                                await getAuthToken();
                              console.log(
                                "payload for doing axios request->",
                                payload
                              );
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
                                if (
                                  sender_data ||
                                  receiver_data ||
                                  seller_data
                                ) {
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

                                  if (
                                    sender_token ||
                                    receiver_token ||
                                    seller_token
                                  ) {
                                    // console.log("pres pres");
                                    let firebase_data = {
                                      screenId: contract_id,
                                      screen: "ContractScreen",
                                    };
                                    // Notification messages
                                    const project_complete_congrats_message = `Congratulations! on completing Project on trustopay`;
                                    const seller_message = `You have successfully received your payment for "${project_name}" in your bank account.`;

                                    // Send notifications
                                    const response_from_firebase =
                                      await Promise.all([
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
                                console.error(
                                  "No response received:",
                                  error.request
                                );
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
                              message:
                                "Payment is being declined from admin level :(",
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

                const existing_document =
                  await AdminContractPayoutApproval.findOne({
                    contract_unique_id: contract_unique_id,
                  });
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

                  const seller_data = await Users.findById({ _id: seller });
                  //firebase notification
                  console.log(
                    "from Buyer contract is successfully confirmed delivered"
                  );
                  if (seller_data) {
                    const {
                      fcm_token: seller_token,
                      username: seller_username,
                    } = seller_data;

                    if (seller_token) {
                      let sellerMessage;
                      let firebase_data = {
                        screenId: contract_id,
                        screen: "ContractScreen",
                      };
                      sellerMessage = `You will get your payment within 24 hours`;
                      const response_from_firebase =
                        await sendNotificationFromFirebase(
                          seller_token,
                          project_name,
                          sellerMessage,
                          firebase_data
                        );
                      console.log(
                        "in return from firebase -->",
                        response_from_firebase
                      );
                    }
                  }

                  res.status(200).json({
                    status: 200,
                    success: true,
                    message:
                      "payout request has been send to admin level for approval, ur payment will credited in 24 hr",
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
          } else {
            res.status(409).json({
              status: 409,
              success: false,
              message:
                "payout-request already been send to admin level for approval , thank you:)",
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
  } else {
    console.log(" Not access");
    res.status(400).json({
      status: 400,
      success: false,
      error: `Token is not valid : relogin`,
    });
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

/**
 * Check UPI Payment Status
 * 
 * API Endpoint: POST /api/private/v1/check-payment-status/:contract_id
 * 
 * Request Format:
 * URL Params: contract_id (MongoDB ObjectId)
 * Body: { "payment_id": "uuid-format-string" }
 * 
 * Example:
 * curl --location 'http://127.0.0.1:8081/api/private/v1/check-payment-status/6798ad03b7f0b46645dca472' \
 * --header 'Content-Type: application/json' \
 * --data '{ "payment_id":"2dca19f1-ca40-48b9-a4f9-d959ce61b525" }'
 * 
 * Response:
 * - SUCCESS: Payment verified and contract updated
 * - PENDING: Payment still processing
 * - FAILED/CANCELLED: Payment failed
 */
const checkUPIPaymentStatus = async (req, res) => {
  try {
    // Input validation
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    // Validate required fields
    if (!req.params.contract_id) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Contract ID is required",
      });
    }

    if (!req.body.payment_id) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Payment ID is required",
      });
    }

    // Validate contract_id format
    if (!mongoose.Types.ObjectId.isValid(req.params.contract_id)) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid contract ID format",
      });
    }

    const payment_id = req.body.payment_id.trim();
    const contract_id = mongoose.Types.ObjectId.createFromHexString(
      req.params.contract_id
    );
    const pay_status = true;

    console.log(`Checking payment status - Contract: ${contract_id}, Payment: ${payment_id}`);

    // Database connection
    try {
      Connection(URL);
    } catch (connectionError) {
      console.error("Database connection error:", connectionError);
      return res.status(500).json({
        status: 500,
        success: false,
        message: "Database connection failed",
      });
    }

    // Find contract
    const contract = await Contract.findById(contract_id).lean();
    if (!contract) {
      return res.status(404).json({
        status: 404,
        success: false,
        message: "Contract not found",
      });
    }

    const {
      payments_to_trustopay,
      project_name,
      seller,
      buyer,
      project_amount,
    } = contract;

    // Validate required contract fields
    if (!payments_to_trustopay || !Array.isArray(payments_to_trustopay)) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: "Invalid contract data: payments_to_trustopay not found",
      });
    }

    // Find payment record
    const payment_id_found = payments_to_trustopay.find(
      (payment) => payment?.payment_id === payment_id
    );

    if (!payment_id_found) {
      return res.status(404).json({
        status: 404,
        success: false,
        message: "No payment record was found for the provided contract ID. Please verify the contract ID and try again.",
      });
    }

    // Prepare payload for payment verification
    const payload = {
      paymentId: payment_id,
    };

    // Get auth token
    let get_auth_token_of_subspace;
    try {
      get_auth_token_of_subspace = await getAuthToken();
      if (!get_auth_token_of_subspace) {
        throw new Error("Failed to retrieve auth token");
      }
    } catch (authError) {
      console.error("Auth token error:", authError);
      return res.status(500).json({
        status: 500,
        success: false,
        message: "Authentication failed",
      });
    }

    const headers = {
      Authorization: `Bearer ${get_auth_token_of_subspace}`,
      "Content-Type": "application/json",
    };

    // Make payment verification request
    let response;
    try {
      response = await axios.post(
        API_URL_FOR_VERIFY_PAYMENT_STATUS_OF_SUBSPACE,
        payload,
        { headers }
      );
    } catch (axiosError) {
      console.error("Payment verification request failed:", axiosError);
      return handleAxiosError(axiosError, res);
    }

    console.log("Payment verification response status:", response?.status);
    
    if (response?.status === 200 && response?.data?.status === "SUCCESS") {
      console.log("Payment verification successful");

      try {
        // Check if payment is already processed to avoid duplicate financial updates
        if (payment_id_found.payment_done_status === false) {
          // Update contract payment status
          await Contract.updateOne(
            {
              payments_to_trustopay: { $elemMatch: { payment_id } },
            },
            {
              $set: {
                "payments_to_trustopay.$.payment_done_status": pay_status,
                "project_milestone_timeline.payment_made_to_trustopay": pay_status,
                "project_milestone_timeline.seller_started_working": true,
              },
            },
            { new: true }
          );

          // Update user transaction record and financial data
          await Users.updateOne(
            {
              "transactions_record.pay_in_transaction_record": {
                $elemMatch: { payment_id, paid_status: false },
              },
            },
            {
              $set: {
                "transactions_record.pay_in_transaction_record.$.paid_status": pay_status,
              },
              $inc: {
                "financial_data.total_spent": project_amount,
                "financial_data.payable": -project_amount,
              },
            }
          );
        } else {
          console.log("Payment already processed, skipping financial data update");
        }

        // Send notifications
        try {
          const [seller_data, buyer_data] = await Promise.all([
            Users.findById(seller).lean(),
            Users.findById(buyer).lean()
          ]);

          if (seller_data && buyer_data) {
            const { fcm_token: seller_token } = seller_data;
            const { username: buyer_username } = buyer_data;
            
            if (seller_token) {
              const firebase_data = {
                screenId: contract_id,
                screen: "milestone",
              };
              const sellerMessage = `${buyer_username} sent payment to Trustopay. You can now begin work.`;
              
              try {
                await sendNotificationFromFirebase(
                  seller_token,
                  project_name,
                  sellerMessage,
                  firebase_data
                );
              } catch (firebaseError) {
                console.error("Firebase notification failed:", firebaseError);
                // Don't fail the main request for notification errors
              }
            }
          }
        } catch (notificationError) {
          console.error("Error fetching user data for notifications:", notificationError);
          // Don't fail the main request for notification errors
        }

        // Update notification
        try {
          await Notification.findByIdAndUpdate(
            contract_id.notification_id,
            {
              $set: {
                user_id: seller,
                message: "Buyer made payment to trustopay, now you can start working on project and deliver the project.",
                time: Date.now(),
              },
            },
            { new: true }
          );
        } catch (notificationUpdateError) {
          console.error("Notification update failed:", notificationUpdateError);
          // Don't fail the main request for notification update errors
        }

        return res.status(200).json({
          status: 200,
          success: true,
          message: "Payment Successful :)",
          data: response.data,
        });

      } catch (updateError) {
        console.error("Database update error:", updateError);
        return res.status(500).json({
          status: 500,
          success: false,
          message: "Payment verified but failed to update records",
        });
      }
    } else {
      // Handle different payment statuses
      const paymentStatus = response?.data?.status;
      let message;
      let successStatus;
      
      switch (paymentStatus) {
        case "PENDING":
          message = "Your payment is currently pending. Please complete the payment process at your earliest convenience. Thank you!";
          successStatus = "PENDING";
          break;
        case "FAILED":
          message = "Payment verification failed. Please check your payment details and try again.";
          successStatus = false;
          break;
        case "CANCELLED":
          message = "Payment was cancelled. Please initiate a new payment if needed.";
          successStatus = false;
          break;
        default:
          message = "Payment status is unknown. Please contact support for assistance.";
          successStatus = "UNKNOWN";
      }
      
      return res.status(200).json({
        status: 200,
        success: successStatus,
        message: message,
        data: response?.data || {},
        payment_status: paymentStatus || "UNKNOWN"
      });
    }

  } catch (error) {
    console.error("Unexpected error in checkUPIPaymentStatus:", error);
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Internal server error occurred",
    });
  }
};

// Helper function to handle axios errors
const handleAxiosError = (error, res) => {
  if (error.response) {
    // The request was made and the server responded with a status code
    // that falls out of the range of 2xx
    console.error("Error response data:", error.response.data);
    console.error("Error response status:", error.response.status);
    console.error("Error response headers:", error.response.headers);
    
    const status_code = error.response.status;
    const error_message = error.response.data?.message || "An error occurred";
    
    // Handle specific status codes
    switch (status_code) {
      case 400:
        console.error("Bad Request:", error_message);
        break;
      case 401:
        console.error("Unauthorized:", error_message);
        break;
      case 403:
        console.error("Forbidden:", error_message);
        break;
      case 404:
        console.error("Not Found:", error_message);
        break;
      case 500:
        console.error("Internal Server Error:", error_message);
        break;
      default:
        console.error("An error occurred:", error_message);
        break;
    }
    
    return res.status(status_code).json({
      status: status_code,
      success: false,
      message: error_message,
    });
  } else if (error.request) {
    // The request was made but no response was received
    console.error("No response received:", error.request);
    return res.status(408).json({
      status: 408,
      success: false,
      message: "Request timeout - no response received",
    });
  } else {
    // Something happened in setting up the request that triggered an Error
    console.error("Request setup error:", error.message);
    return res.status(400).json({
      status: 400,
      success: false,
      message: "Request configuration error",
    });
  }
};

module.exports = {
  sendUPIPaymentRequestIntentOfSubspace,
  sendUPIPaymentRequestOfSubspace,
  sendBankPayoutRequest,
  webCallBackHook,
  checkUPIPaymentStatus,
  updatePayoutRequestFromUser,
  updateStatusOfPayout,
};
