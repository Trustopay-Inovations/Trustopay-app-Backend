const axios = require('axios');
const fs = require('fs');

const { Connection} = require("../database/connect");
const URL = process.env.MONGO_CONN;
const DECRYPTED_ACCESS_TOKEN_SECRET_KEY = process.env.DECRYPTED_ACCESS_TOKEN_SECRET_KEY;

const SUBSPACE_CLIENT_ID = process.env.SUBSPACE_CLIENT_ID;
const SUBSPACE_CLIENT_SECRET = process.env.SUBSPACE_CLIENT_SECRET;
const API_URL_FOR_CREATE_AUTH_OF_SUBSPACE = process.env.API_URL_FOR_CREATE_AUTH_OF_SUBSPACE;
const SUBSPACE_TOKEN_FILE = process.env.SUBSPACE_TOKEN_FILE; // File to store the token

const FAST_TWO_SMS_POST_API_URL = process.env.FAST_TWO_SMS_POST_API_URL
const FAST_TWO_SMS_DLT_SMS_API_KEY = process.env.FAST_TWO_SMS_DLT_SMS_API_KEY
const FAST_TWO_SMS_DLT_SMS_SENDER_ID = process.env.FAST_TWO_SMS_DLT_SMS_SENDER_ID
const FAST_TWO_SMS_DLT_SMS_CONTENT_TEMPLATE_MESSAGE_CODE = process.env.FAST_TWO_SMS_DLT_SMS_CONTENT_TEMPLATE_MESSAGE_CODE
const FAST_TWO_SMS_DLT_SMS_ROUTE = process.env.FAST_TWO_SMS_DLT_SMS_ROUTE

const { Users } = require("../model/user.model");
const { AI_Subscription } = require('../model/ai_subscription.model');
const { validationResult} = require("express-validator");
const { otpVerification } = require("../helpers/otp.validate");
const passwordValidator = require("password-validator");
const uuid = require("uuid");
const COOLDOWN_PERIOD_SENDING_MESSAGE = 60 * 1000; // 1 minute cooldown period in milliseconds


const {
  signToken,
  generateOTP,
  encryptWithCryptoJs
} = require("../middleware/config");

var password_schema = new passwordValidator();
password_schema
  .is()
  .min(8) // Minimum length 8
  .is()
  .max(100) // Maximum length 100
  .has()
  .uppercase() // Must have uppercase letters
  .has()
  .lowercase() // Must have lowercase letters
  .has()
  .digits(1) // Must have at least 2 digits
  .has()
  .not()
  .spaces() // Should not have spaces
  .has()
  .symbols()
  .is()
  .not()
  .oneOf(["Passw0rd", "Password123"]);

const userSignupFromFastTwoSms = async (req, res) => {
  const errors = validationResult(req);

  // Test users array
  const test_users = [
    { email: "mady@gmail.com", phone: "+918828768148", username: "mady", otp: "989898" },
    { email: "Jainish@trustopay.com", phone: "+917984731175", otp: "989898" },
    { email: "sumitjr3@gmail.com", phone: "+919767023077", otp: "989898" },
    { email: "tisha@trustopay.com", phone: "+919974592340", otp: "989898" },
    { email: "jyoti@trustopay.com", phone: "+919327072213", otp: "989898" },
    { email: "yc@trustopay.com", phone: "+919879879879", otp: "989898" },
    // Add more test users as needed
  ];

  // Check if the user is a test user
  const test_user_email = test_users.find(user => user.email === req.body.email);
  const test_user_phone = test_users.find(user => user.phone === req.body.phone);
  const email = test_user_email ? test_user_email.email.toLowerCase() : (req.body.email || '').toLowerCase();
  // const email = (req.body.email || '').toLowerCase();

  // const password = req.body.password;
  const username = req.body.username;
  const phone_no = test_user_phone ? test_user_phone.phone : req.body.phone;

  console.log("signup for phone_no->", phone_no);

  // Check if the username is valid
  if (username.length < 3) {
    console.log("username is invalid");
    return res.status(400).json({
      status: 400,
      success: false,
      message: 'Please enter a valid username.',
    });

  }

  // Check if the phone number is valid
  // if (phone_no.length !== 10) {
  //   console.log("phone_no is invalid");
  //   return res.status(400).json({
  //     status: 400,
  //     success: false,
  //     message: 'Please enter a valid 10-digit mobile number.',
  //   });
  // }

  let phone_no_for_fast_two_sms = phone_no;

  // Check if the phone number starts with +91 or 91
  if (phone_no_for_fast_two_sms.startsWith('+91')) {
    phone_no_for_fast_two_sms = phone_no_for_fast_two_sms.slice(3); // Remove the first three characters (+91)
  } else if (phone_no_for_fast_two_sms.startsWith('91')) {
    phone_no_for_fast_two_sms = phone_no_for_fast_two_sms.slice(2); // Remove the first two characters (91)
  }

  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: "Something went wrong!",
      error: errors,
    });
  }

  try {
    Connection(URL);
    const exist_user = await Users.findOne({
      $or: [{ email }, { phone: phone_no }]
    });


    console.log("exist user", exist_user, `${exist_user?.phone === phone_no}`);

    if (exist_user && exist_user.phone === phone_no && exist_user?.verified) {
      return res.status(400).json({
        status: 400,
        success: false,
        message: 'Email or mobile number is already registered.',
      });
    }
    const user_id = uuid.v4().split("-")[0]; // Using the first part of a UUID

    // let otp = (await generateOTP(6)).toString();
    // console.log("otp before->", otp);
    // Check if the user is a test user
    const test_user_otp = test_users.find(user => user.phone === phone_no);
    let otp;
    const current_date = new Date();

    const aiSubscriptionAdding = async (userId, subscriptionType) => {
      // Create a new subscription object
      const new_subscription = new AI_Subscription({
        user_owned_id: userId, // Link the subscription to the user
        type: subscriptionType, // Set the subscription type
        subscription_start_date: Date.now(),
        subscription_end_date: null, // For free-tier, this might not be needed
        billing_cycle: subscriptionType === 'paid' ? 'monthly' : null, // Set billing cycle for paid tier
        next_billing_date: subscriptionType === 'paid' ? null : null, // No billing for free tier
        free_tier_usage: {
          status: subscriptionType === 'free' ? 'active' : 'inactive',
          request_limit: 100, // Default for free tier
          character_limit: 1000, // Default for free tier
          requests_made: 0,
          character_used: 0,
          monthly_reset_date: Date.now(), // This should be checked to reset usage monthly
        },
        paid_tier_usage: {
          status: subscriptionType === 'paid' ? 'active' : 'inactive',
          request_limit: subscriptionType === 'paid' ? 1000 : 0, // Set appropriate limits for paid tier
          character_limit: subscriptionType === 'paid' ? 10000 : 0, // Set appropriate limits for paid tier
          requests_made: 0,
          character_used: 0,
        }
      });

      // Save the subscription document
      const new_subscription_id = await new_subscription.save();
      // Update the user document with the new subscription ID
      await Users.findByIdAndUpdate(userId, { $set: { "ai_subscription_id": new_subscription_id._id } });

    }

    if (test_user_otp) {
      otp = test_user_otp.otp; // Use the predefined OTP for the test user

      const new_user_signup = await Users.findOneAndUpdate(
        { phone: phone_no, email },
        {
          phone: phone_no,
          email,
          user_id,
          username,
          otp,
          otp_expiration: new Date(current_date.getTime()),
          last_otp_request: new Date(current_date.getTime()),
        },
        { upsert: true, setDefaultsOnInsert: true, new: true }
      );
      // Check if the user already has an ai_subscription_id
      if (!new_user_signup.ai_subscription_id) {
        aiSubscriptionAdding(new_user_signup._id, 'free');
      }
      // console.log(`new signup- ${new_user_signup}`);
      return res.status(200).json({
        status: 200,
        success: true,
        message: `OTP Sent Successfully:)`,
      });
    } else {
      otp = (await generateOTP(6)).toString(); // Generate a random OTP for other users
    }

    try {

      const fast_two_dlt_sms_request_body = {
        route: FAST_TWO_SMS_DLT_SMS_ROUTE,
        sender_id: FAST_TWO_SMS_DLT_SMS_SENDER_ID,
        message: FAST_TWO_SMS_DLT_SMS_CONTENT_TEMPLATE_MESSAGE_CODE,
        variables_values: otp,
        schedule_time: 0,
        flash: 0,
        numbers: phone_no_for_fast_two_sms
      };
      // Make the POST request with axios
      const response = await axios.post(FAST_TWO_SMS_POST_API_URL, fast_two_dlt_sms_request_body, {
        headers: {
          'Content-Type': "application/json",
          "Authorization": FAST_TWO_SMS_DLT_SMS_API_KEY
        },
      });

      // Log the response from the API
      // console.log('Response Data:', response.data);
      if (response.data.return === true) {

        const new_user_signup = await Users.findOneAndUpdate(
          { phone: phone_no, email },
          {
            phone: phone_no,
            email,
            user_id,
            username,
            otp,
            otp_expiration: new Date(current_date.getTime()),
            last_otp_request: new Date(current_date.getTime()),
          },
          { upsert: true, setDefaultsOnInsert: true, new: true }
        );

        // Check if the user already has an ai_subscription_id
        if (!new_user_signup.ai_subscription_id) {
          aiSubscriptionAdding(new_user_signup._id, 'free');
        }
        return res.status(200).json({
          status: 200,
          success: true,
          message: `OTP Sent Successfully:)`,
        });
      } else {
        return res.status(403).json({
          status: 400,
          success: false,
          message: `OTP not sended :(`,
        });
      }
    } catch (error) {
      // Log any errors that occur during the request
      console.error('Error making POST request:', error);
      return res.status(400).json({
        status: 400,
        success: false,
        message: `${error.message}`,
      });
    };

  }
  catch (err) {
    console.log("err in catch block", err);
    res.status(400).json({
      status: 400,
      success: false,
      err: `${err}`,
    });
  }

};

const loginWithFastTwoSms = async (req, res) => {
  const errors = validationResult(req);
  // const email = req.body.email;
  const test_users = [
    { email: "Jainish@trustopay.com", phone: "+917984731175", otp: "989898" },
    { email: "jainishgupta84@trustopay.com", phone: "+918000071238", otp: "989898" },
    { email: "sumitjr3@gmail.com", phone: "+919767023077", otp: "989898" },
    { email: "tisha@trustopay.com", phone: "+919974592340", otp: "989898" },
    { email: "jyoti@trustopay.com", phone: "+919327072213", otp: "989898" },
    { email: "yc@trustopay.com", phone: "+919879879879", otp: "989898" }
    // Add more test users as needed
  ];
  const test_user_phone = test_users.find(user => user.phone === req.body.phone);

  const phone_no = test_user_phone ? test_user_phone.phone : req.body.phone;
  // console.log(` phone-${phone_no}`);

  // const phone_no = req.body.phone;

  let phone_no_for_fast_two_sms = phone_no;

  if (phone_no_for_fast_two_sms.startsWith('+91')) {
    phone_no_for_fast_two_sms = phone_no_for_fast_two_sms.slice(3); // Remove the first three characters (+91)
  } else if (phone_no_for_fast_two_sms.startsWith('91')) {
    phone_no_for_fast_two_sms = phone_no_for_fast_two_sms.slice(2); // Remove the first two characters (91)
  }
  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      Connection(URL);
      const user_detail = await Users.findOne({
        phone: phone_no,
      });
      // console.log(`phone-->`,phone_no,user_detail);
      if (!user_detail) {
        console.log("User not found");
        return res.status(404).json({
          status: 404,
          success: false,
          message: "user not found! please do signup first :)",
        });
      }

      // let otp = (await generateOTP(6)).toString();
      // console.log("otp before->", otp);

      // Check if the user is a test user
      const test_user_otp = test_users.find(user => user.phone === phone_no);
      let otp;
      const current_date = new Date();

      if (test_user_otp) {
        otp = test_user_otp.otp; // Use the predefined OTP for the test user
        const update_result = await Users.findOneAndUpdate(
          { phone: phone_no },
          {
            $set: {
              // access_token,
              otp,
              otp_expiration: new Date(current_date.getTime()),
            },
          },
          { new: true, upsert: true, setDefaultsOnInsert: true }
        ).exec();
        // console.log(update_result);
        if (!update_result) {
          console.log("User not updated !");
          return res.status(400).json({
            status: 400,
            success: false,
            message: "User not updated!",
          });
        }
        return res.status(200).json({
          status: 200,
          success: true,
          message: `OTP Sent Successfully:)`,
        });
      } else {
        otp = (await generateOTP(6)).toString(); // Generate a random OTP for other users
      }


      try {
        const fast_two_dlt_sms_request_body = {
          route: FAST_TWO_SMS_DLT_SMS_ROUTE,
          sender_id: FAST_TWO_SMS_DLT_SMS_SENDER_ID,
          message: FAST_TWO_SMS_DLT_SMS_CONTENT_TEMPLATE_MESSAGE_CODE,
          variables_values: otp,
          schedule_time: 0,
          flash: 0,
          numbers: phone_no_for_fast_two_sms
        };
        // Make the POST request with axios
        const response = await axios.post(FAST_TWO_SMS_POST_API_URL, fast_two_dlt_sms_request_body, {
          headers: {
            "Content-Type": "application/json",
            "Authorization": FAST_TWO_SMS_DLT_SMS_API_KEY
          },
        });

        // Log the response from the API
        console.log('Response Data:', response.data);
        if (response.data.return === true) {
          const update_result = await Users.findOneAndUpdate(
            { phone: phone_no },
            {
              $set: {
                // access_token,
                otp,
                otp_expiration: new Date(current_date.getTime()),
              },
            },
            { new: true, upsert: true, setDefaultsOnInsert: true }
          ).exec();
          // console.log(update_result);
          if (!update_result) {
            console.log("User not updated !");
            return res.status(400).json({
              status: 400,
              success: false,
              message: "User not updated!",
            });
          }
          return res.status(200).json({
            status: 200,
            success: true,
            message: `OTP Sent Successfully:)`,
          });
        } else {
          return res.status(403).json({
            status: 400,
            success: false,
            message: `OTP not sended due to ${response.data.errors[0].message}:(`,
          });
        }

      } catch (error) {
        // Log any errors that occur during the request
        console.error('Error making POST request:', error);
        return res.status(400).json({
          status: 400,
          success: false,
          message: `${error.message}`,
        });
      }

    } catch (error) {
      console.log("catch");
      res.status(400).json({
        status: 400,
        message: `Something went wrong==> ${error}`,
        error: error,
      });
    }
  }
};
const verifyOtpWithFastTwoSms = async (req, res) => {

  const errors = validationResult(req);
  const { otp, phone } = req.body;

  console.log("verifying Otp for ->", phone);

  // Check if the OTP is valid
  if (otp.length !== 6) {
    console.log("OTP is invalid");
    return res.status(400).json({
      status: 400,
      success: false,
      message: `OTP must be 6 digits long!`,
    });
  }


  // Check if the phone number is valid
  if (phone.length < 10) {
    console.log("Phone number is invalid");
    return res.status(400).json({
      status: 400,
      success: false,
      message: `Phone number is invalid!`,
    });
  }

  let phone_no_for_fast_two_sms = phone;

  if (phone_no_for_fast_two_sms.startsWith('+91')) {
    phone_no_for_fast_two_sms = phone_no_for_fast_two_sms.slice(3); // Remove the first three characters (+91)
  } else if (phone_no_for_fast_two_sms.startsWith('91')) {
    phone_no_for_fast_two_sms = phone_no_for_fast_two_sms.slice(2); // Remove the first two characters (91)
  }
  if (!errors.isEmpty()) {
    res.status(400).json({
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      await Connection(URL);
      const user_data = await Users.findOne({
        phone,
        otp,
      });
      if (!user_data) {
        return res.status(400).json({
          status: 400,
          success: false,
          message: `you entered wrong otp or phone number is incorrect:(`,
        });
      }

      const is_otp_expired = await otpVerification(user_data.otp_expiration);

      if (is_otp_expired) {
        return res.status(400).json({
          status: 400,
          success: false,
          message: `Your Otp is Expired!`,
        });
      };

      let access_token_from_sign_token = await signToken(user_data.role);
      console.log("access_token->", access_token_from_sign_token);
      const user_data_update = await Users.findOneAndUpdate({ phone }, { verified: true, otp: "" });


      let access_token_with_user_id = access_token_from_sign_token + "_@!_" + user_data_update._id;
      const encrypted_access_token = encryptWithCryptoJs(access_token_with_user_id, DECRYPTED_ACCESS_TOKEN_SECRET_KEY)

      user_data_update.access_token = undefined;

      return res.status(200).json({
        status: 200,
        success: true,
        message: `OTP verified successfully & User Logged-In successfully:)`,
        data: user_data_update,
        access_token: encrypted_access_token
      });
    } catch (err) {
      console.log("err in catch block", err);
      res.status(400).json({
        status: 400,
        success: false,
        err: `${err}`,
      });
    }
  }
};


const createAndFetchAuthTokenOfSubspace = async (req, res) => {
  console.log("Creating and fetching auth token for Subspace...");
  try {
    const response = await axios.post(API_URL_FOR_CREATE_AUTH_OF_SUBSPACE, {
      clientId: SUBSPACE_CLIENT_ID,
      clientSecret: SUBSPACE_CLIENT_SECRET
    });
    // console.log(response);
    const authToken = response.data.authToken; // Adjust according to API response structure
    // console.log(authToken);
    if (authToken) {
      // Store the token securely
      fs.writeFileSync(SUBSPACE_TOKEN_FILE, authToken, { mode: 0o600 }); // Restrict file permissions
      console.log('Auth token updated successfully.');
    } else {
      console.error('Failed to retrieve auth token from API.');
    }
  } catch (error) {
    console.error('Error fetching auth token:', error.message);
  }
}

// Function to retrieve the auth token from the file
const getAuthToken = async (req, res) => {

  try {
    return fs.readFileSync(SUBSPACE_TOKEN_FILE, 'utf8').trim();
  } catch (error) {
    console.error('Error reading auth token file:', error.message);
    return null;
  }

}
module.exports = {
  createAndFetchAuthTokenOfSubspace,
  getAuthToken,
  userSignupFromFastTwoSms,
  loginWithFastTwoSms,
  verifyOtpWithFastTwoSms
};
