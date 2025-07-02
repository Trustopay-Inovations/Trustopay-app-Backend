const { Connection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/user.model");
const { validationResult, body } = require("express-validator");
const { generateBankId } = require("../helpers/generate_random_id");
const { extractUserIdAfterToken } = require("../middleware/config");
const { getAuthToken } = require("../controller/auth_controller");
const axios = require("axios");
const { MilestoneContract } = require("../model/milestonecontract.model");
const mongoose = require('mongoose');
const API_URL_FOR_SEND_OTP_FOR_AADHAR_FROM_SUBSPACE =
  process.env.API_URL_FOR_SEND_OTP_FOR_AADHAR_FROM_SUBSPACE;
const API_URL_FOR_VERICATION_OF_AADHAR_FROM_SUBSPACE =
  process.env.API_URL_FOR_VERICATION_OF_AADHAR_FROM_SUBSPACE;
const API_URL_FOR_VERICATION_OF_PANCARD_FROM_SUBSPACE =
  process.env.API_URL_FOR_VERICATION_OF_PANCARD_FROM_SUBSPACE;

const fetchOneUser = async (req, res) => {
  const errors = validationResult(req);

  const phone_number = req.params.phone;

  console.log("fetching user data of " + phone_number+ " by " + req.user._id);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      message: "Bad request error",
      errors: errors.array(),
    });
  } else {
    try {
      Connection(URL);

      const user_data = await Users.findOne(
        { phone: phone_number },
        {
          orders: 0,
          user_progress_id: 0,
          user_contracts: 0,
          currency: 0,
          friends: 0,
          reset_password_bool: 0,
          password: 0,
          secret: 0,
          access_token: 0,
          otp: 0,
          otp_expiration: 0,
        }
      );
      console.log("Getting Data of user--->", phone_number);

      if (user_data) {
        res.status(200).json({
          status: 200,
          success: true,
          data: user_data,
        });
      } else {
        res.status(404).json({
          status: 404,
          success: false,
          message: "user data not found :(",
        });
      }
    } catch (err) {
      console.log("err in catch block-->", err);
      res.status(400).json({
        status: 400,
        success: false,
        err: `${err}`,
      });
    }
  }
};
const fetchUserData = async (req, res) => {
  const _id = req.params.id;

  console.log("fetching user data of " + req.user._id);

  try {
    Connection(URL);
    const user_data = await Users.findById(
      { _id },
      { password: 0, access_token: 0, otp: 0 }
    );
    console.log("Getting Data of user--->", _id);

    res.status(200).json({
      status: 200,
      success: true,
      user_data,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      status: 400,
      success: false,
      err: `${err}`,
    });
  }
};
const addBankAccount = async (req, res) => {
  const errors = validationResult(req);
  const _id = req.params.user_id;
  const { bank_ifsc_number, bank_account_number } = req.body;
  const user_id_from_token = extractUserIdAfterToken(req, res);

  console.log("adding bank account of " + _id + "by " + req.user._id);

  if (_id === user_id_from_token) {
    console.log("access");
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 400,
        message: "Bad request error",
        errors: errors.array(),
      });
    } else {
      try {
        Connection(URL);
        const bank_id = generateBankId();
        // console.log(bank_id);
        let bank_obj = {
          bank_unique_id: bank_id,
          bank_account_number,
          bank_ifsc_number,
        };
        const update_bank_account = await Users.findOneAndUpdate(
          {
            _id,
            "user_confidential_data.bank_data.bank_account_number": {
              $ne: bank_obj.bank_account_number,
            },
          },
          { $push: { "user_confidential_data.bank_data": bank_obj } }
        );
        // console.log(update_bank_account);
        if (update_bank_account) {
          res.status(200).json({
            status: 200,
            success: true,
            message: "bank account added :)",
          });
        } else {
          res.status(409).json({
            status: 404,
            success: false,
            message: "bank account is already exist :)",
          });
        }
      } catch (err) {
        console.log("error in catch-->", err);
        res.status(400).json({
          status: 400,
          success: false,
          error: `${err.message}`,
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
const fetchBankAccount = async (req, res) => {
  const errors = validationResult(req);
  const _id = req.params.user_id;

  console.log("fetching bank account of " + _id + "by " + req.user._id);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      message: "Bad request error",
      errors: errors.array(),
    });
  } else {
    try {
      Connection(URL);
      const fetch_bank_document = await Users.findById(
        { _id },
        {
          user_confidential_data: { bank_data: 1 },
        }
      );
      // Check if document was found
      if (!fetch_bank_document) {
        return res.status(404).json({
          status: 404,
          success: false,
          message: "User not found to fetch the bank details",
        });
      }
      // Transforming the data
      const transformData = (data) => {
        // console.log(data);
        if (!data || !data.bank_data || data.bank_data.length === 0)
          return { bank_data: [] };
        return {
          ...data,
          bank_data: data.bank_data.map((bank) => ({
            ...bank,
            bank_account_number: bank.bank_account_number
              ? `XXXXXXXXXX${String(bank.bank_account_number).slice(-4)}`
              : "N/A",
            bank_ifsc_number: bank.bank_ifsc_number
              ? bank.bank_ifsc_number
              : "N/A",
          })),
        };
      };

      // Applying the transformation
      const transformedData = transformData(
        fetch_bank_document.user_confidential_data
      );
      if (fetch_bank_document) {
        res.status(200).json({
          status: 200,
          success: true,
          data: transformedData,
          // transformedData
        });
      } else {
        res.status(404).json({
          status: 404,
          success: false,
          message: "bank account is not exist :)",
        });
      }
    } catch (err) {
      console.log("error in catch ->", err);
      res.status(400).json({
        status: 400,
        success: false,
        error: `${err.message}`,
      });
    }
  }
};
const addFcmToken = async (req, res) => {
  const errors = validationResult(req);
  const _id = req.params.user_id;
  const { fcm_token } = req.body;

  console.log("adding fcm token of " + _id + "by " + req.user._id);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      message: "Bad request error",
      errors: errors.array(),
    });
  } else {
    try {
      Connection(URL);

      const update_fcm_token = await Users.findOneAndUpdate(
        {
          _id,
        },
        { $set: { "fcm_token": fcm_token } }
      );
      // console.log(update_bank_account);
      if (update_fcm_token) {
        res.status(200).json({
          status: 200,
          success: true,
          message: "fcm token added :)",
        });
      } else {
        res.status(409).json({
          status: 404,
          success: false,
          message: "fcm token is already exist :)",
        });
      }
    } catch (err) {
      console.log("error in catch-->", err);
      res.status(400).json({
        status: 400,
        success: false,
        error: `${err.message}`,
      });

    }
  }
};
const fetchUserTransactionRecordHistory = async (req, res) => {
  const errors = validationResult(req);
  const _id = req.params.user_id;

  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      message: "Bad request error",
      errors: errors.array(),
    });
  } else {
    try {
      Connection(URL);
      const user_data = await Users.findById(
        { _id },
        { transactions_record: 1 }
      );
      // console.log(user_data);

      res.status(200).json({
        status: 200,
        success: true,
        user_transaction_data: user_data,
      });
    } catch (err) {
      console.log(err);
      res.status(400).json({
        status: 400,
        success: false,
        err: `${err}`,
      });
    }
  }
};
const sendOtpAadharKyc = async (req, res) => {
  const errors = validationResult(req);
  const user_id = req.params.user_id;
  const { aadhar_number } = req.body;

  console.log("sending otp for aadhar of " + aadhar_number + "by " + req.user._id);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      message: "Bad request error",
      errors: errors.array(),
    });
  } else {
    try {
      Connection(URL);

      const get_auth_token_of_subspace = await getAuthToken();

      // const headers = {
      //   Authorization: `Bearer ${get_auth_token_of_subspace}`,
      //   "Content-Type": "application/json",
      // };
      const response = await axios.get(
        `${API_URL_FOR_SEND_OTP_FOR_AADHAR_FROM_SUBSPACE}?aadhaarNumber=${aadhar_number}`,
        {
          headers: {
        Authorization: `Bearer ${get_auth_token_of_subspace}`,
          },
        }
      );
      console.log("aadhar otp request sent successfully");

      if (response?.status === 200) {
        let kyc_transaction_record = {
          ref_id: response.data.refId,
          order_id: response.data.orderId,
        };

        await Users.findByIdAndUpdate(
          { _id: user_id },
          {
            $set: {
              kyc_verification_transactions_id: kyc_transaction_record,
              "user_confidential_data.aadhar_card_data.aadhar_number":
                aadhar_number,
            },
          }
        );
        return res.status(200).json({
          status: 200,
          success: true,
          message: `Aadhar OTP request send successfully`,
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
const verifyOtpAadharKyc = async (req, res) => {
  const errors = validationResult(req);
  const user_id = req.params.user_id;
  const { aadhar_number_otp } = req.body;

  console.log("verifying otp for aadhar of " + aadhar_number_otp + "by " + req.user._id);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      message: "Bad request error",
      errors: errors.array(),
    });
  } else {
    try {
      Connection(URL);
      const {
        kyc_verification_transactions_id: { ref_id, order_id },
        user_confidential_data: { aadhar_card_data },
      } = await Users.findById({ _id: user_id });
      const get_auth_token_of_subspace = await getAuthToken();
      // console.log(aadhar_card_data,"    -->",ref_id,order_id);
      const headers = {
        Authorization: `Bearer ${get_auth_token_of_subspace}`,
        "Content-Type": "application/json",
      };
      // console.log(`${API_URL_FOR_VERICATION_OF_AADHAR_FROM_SUBSPACE}?aadhaarNumber=${aadhar_card_data.aadhar_number}&refId=${ref_id}&orderId=${order_id}&otp=${aadhar_number_otp}`);

      const response = await axios.get(
        `${API_URL_FOR_VERICATION_OF_AADHAR_FROM_SUBSPACE}?aadhaarNumber=${aadhar_card_data.aadhar_number}&refId=${ref_id}&orderId=${order_id}&otp=${aadhar_number_otp}`,
        { headers }
      );
      console.log(response?.data);

      if (response?.status === 200) {
        console.log("aadhar successfully verified:", response?.data);
        let aadhar_card_details = {
          aadhar_number: response.data.number,
          aadhar_dob: response.data.dob,
          aadhar_address: response.data.address,
        };
        await Users.findByIdAndUpdate(
          { _id: user_id },
          {
            $set: {
              "kyc_verified.aadhar_card_verification": true,
              "identity.has_aadharcard_added": true,
              "user_confidential_data.aadhar_card_data": aadhar_card_details,
            },
          }
        );

        return res.status(200).json({
          status: 200,
          success: true,
          message: `Aadhar Card verified successfully :)`,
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
const fetchPanDetailsKyc = async (req, res) => {
  const errors = validationResult(req);
  const { user_id } = req.params;
  const { pan_card_number } = req.body;

  console.log("fetching pan card details of " + pan_card_number + "by " + req.user._id);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      message: "Bad request error",
      errors: errors.array(),
    });
  } else {
    try {
      Connection(URL);
      const get_auth_token_of_subspace = await getAuthToken();
      // console.log(payload);
      const headers = {
        Authorization: `Bearer ${get_auth_token_of_subspace}`,
        "Content-Type": "application/json",
      };

      const response = await axios.get(
        `${API_URL_FOR_VERICATION_OF_PANCARD_FROM_SUBSPACE}?pan=${pan_card_number}`,
        { headers }
      );
      // console.log(response?.data);

      if (response?.status === 200) {
        let pan_card_details = {
          valid: response.data.valid,
          first_name: response.data.first_name,
          last_name: response.data.last_name,
          pan_category: response.data.pan_category,
          aadhaar_linked: response.data.aadhaar_linked,
        };
        await Users.findByIdAndUpdate(
          { _id: user_id },
          {
            $set: {
              "kyc_verified.pan_card_verification": true,
              "identity.has_pancard_added": true,
              "user_confidential_data.pan_card_data": pan_card_details,
            },
          }
        );
        console.log("pan card fetched successfully:", response?.data);
        // await Users.findByIdAndUpdate({_id:user_id},{$set :{kyc_verified:true,"user_confidential_data.aadhar_card":aadhar_number}})
        return res.status(200).json({
          status: 200,
          success: true,
          message: `PAN card fetched and validated successfully :)`,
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
/**
 * Deletes a user account by anonymizing their data and backing up to DeletedUsers collection
 * 
 * @param {Object} req - Express request object
 * @param {Object} req.user - Authenticated user object
 * @param {string} req.user._id - User ID of authenticated user
 * @param {Object} res - Express response object
 * 
 * @returns {Object} Response object
 * @throws {Error} If database operations fail
 * 
 * @status {200} User account deleted successfully
 * @status {400} User has incomplete contracts or update failed
 * @status {404} User not found
 * @status {500} Internal server error
 * 
 * The function:
 * 1. Checks if user exists
 * 2. Verifies user has no incomplete contracts
 * 3. Backs up user data to DeletedUsers collection
 * 4. Anonymizes user data in main Users collection
 */
const deleteUserAccount = async (req, res) => {
  try {
    const user_id = req.user._id;
    console.log("Initiating deletion of user", user_id);

    const user = await Users.findById(user_id);
    
    if (!user) {
      console.log("User not found:", user_id);
      return res.status(404).json({
        status: 404,
        success: false,
        message: "User not found.",
      });
    }

    // check if userid has completed contracts or not in database
    const query = {
      $or: [
        { buyer: user_id,},
        { seller: user_id}
      ]
    };

    const contracts = await MilestoneContract.find(query);

    // check in the milestone contract there is any project_completed_status = false
    const can_delete = !contracts.some(
      (contract) => contract.project_completed_status === false
    );
    
    console.log("Can delete---->", can_delete);
    
    if (!can_delete) {
      console.log("User has incomplete contracts:", contracts.length);
      return res.status(400).json({
        status: 400,
        success: false,
        message: "You have "+ contracts.length + " contracts which are not completed yet.",
      });
    }
    
    // Create a new document in the DeletedUsers collection with the same data as the user
    const DeletedUsers = mongoose.model("DeletedUsers", Users.schema);

    // Check if user already exists in DeletedUsers collection
    const existingDeletedUser = await DeletedUsers.findOne({ _id: user_id });

    if (!existingDeletedUser) {
      // Only save if user doesn't exist in DeletedUsers
      const deletedUser = new DeletedUsers(user.toObject());
      await deletedUser.save();
    }

    // Update user to keep only essential fields
    const updatedUser = await Users.findByIdAndUpdate(
      user_id,
      {
        $set: {
          email: "deleteduser@trustopay.com",
          username: "Deleted User", 
          phone: "xxxxxxxxxxxxx",
          role: user.role,
          deleted: true
        },
        $unset: {
          user_confidential_data: "",
          kyc_verified: "",
          identity: "",
          user_contracts: "",
          fcm_token: "",
          transactions_record: "",
          orders: "",
          friends: "",
          user_progress_id: "",
          currency: "",
          kyc_verification_transactions_id: "",
          reset_password_bool: "",
          password: "",  
          secret: "",
          access_token: "",
          otp: "",
          otp_expiration: ""
        }
      },
      { 
        new: true,
        upsert: true
      }
    );

    if (!updatedUser) {
      console.log("Deleted but failed to update user:", user_id);
      return res.status(400).json({
        status: 400, 
        success: false,
        message: "Failed to update user",
      });
    }

    console.log("User account deleted successfully:", updatedUser._id);
    return res.status(200).json({
      status: 200,
      success: true,
      message: "User account deleted successfully.",
    });

  } catch (err) {
    console.error("Error in deleteUserAccount:", err);
    return res.status(500).json({
      status: 500,
      success: false,
      message: "Internal server error",
      error: err.message
    });
  }
};

module.exports = {
  fetchUserData,
  fetchOneUser,
  addBankAccount,
  fetchBankAccount,
  fetchUserTransactionRecordHistory,
  sendOtpAadharKyc,
  verifyOtpAadharKyc,
  fetchPanDetailsKyc,
  addFcmToken,
  deleteUserAccount,
};
