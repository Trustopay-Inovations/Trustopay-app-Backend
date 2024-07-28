const { getAuthToken } = require("../controller/auth_controller");
const {
  payingCommisionToTrustopay,
  payoutCommisionFromTrustopay,
} = require("../helpers/commission");
const axios = require("axios");
const { validationResult, body } = require("express-validator");
const { Contract } = require("../model/ContractSchema");
const { Connection, Disconnection } = require("../database/connect");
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
  console.log(contract_id);
  const { phone, email, vpa, pan, purpose, amount, metadata } = req.body;
  const new_amount_after_trustopay_commision =
    payingCommisionToTrustopay(amount);
  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    let payment_object_update = {};

    try {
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
      console.log( payload);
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
        Connection(URL);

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
      const payload = {
        paymentId: payment_id,
      };
      const get_auth_token_of_subspace = await getAuthToken();
      console.log( payload);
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
      if (response?.status === 200) {
        console.log("Payment made successfully:", response?.data);

        Connection(URL);
        const update_contract_payments_status = await Contract.updateOne(
          {
            _id: contract_id,
            payments_to_trustopay: { $elemMatch: { payment_id } },
          },
          {
            $set: {
              "payments_to_trustopay.$.payment_done_status": pay_status,
              "project_milestone_timeline.payment_made_to_trustopay":
                pay_status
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
      console.log(get_auth_token_of_subspace, payload);
      const headers = {
        Authorization: `Bearer ${get_auth_token_of_subspace}`,
        "Content-Type": "application/json",
      };

      const response = await axios.post(
        API_URL_FOR_BANK_PAYOUT_REQUEST_OF_SUBSPACE,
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
        return res.status(200).json({
          status: 200,
          success: true,
          message: `UPI-Payment request send successfully`,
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
  }
};
const webCallBackHook = async (req, res) => {
  console.log("req payload", res);
  console.log("res-status", res);
};

module.exports = {
  sendUPIPaymentRequestOfSubspace,
  sendBankPayoutRequest,
  webCallBackHook,
  checkUPIPaymentStatus,
};
