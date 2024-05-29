const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const otpless_client_Id = process.env.OTPLESS_CLIENT_ID;
const otpless_client_Secret = process.env.OTPLESS_CLIENT_SECRET;
const { Users } = require("../model/UserSchema");
const { validationResult } = require("express-validator");
const passwordValidator = require("password-validator");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const uuid = require("uuid");
const {
  signToken,
  signEmailToken,
  verifyEmailToken,
  generateOTP,
  encrypt,
  decrypt,
  encodePassword,
  encryptPassword,
} = require("../middleware/config");
const jwt = require("jsonwebtoken");
const otpLessAuthSDK = require("otpless-node-js-auth-sdk");
// Set the encryption key and initialization vector (IV)
const key = crypto.randomBytes(32); // 256-bit key
const iv = crypto.randomBytes(16); // 128-bit IV

const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);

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

const userSignup = async (req, res) => {
  const errors = validationResult(req);
  const email = req.body.email.toLowerCase();
  const password = req.body.password;
  const username = req.body.username;
  const phone_no = req.body.phone;

  if (!errors.isEmpty()) {
    res.status(400).json({
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      if (password_schema.validate(password) != true) {
        res.status(400).json({
          status: 400,
          success: false,
          message: "Password is Invalid",
        });
      } else {
        Connection(URL);
        const exist_user = await Users.findOne({ email: email });
        console.log("exist user", exist_user);
        if (exist_user) {
          return res.status(401).json({
            status: 401,
            success: false,
            message: `email already exist:(`,
          });
        } else {
          const user_id = uuid.v4().split("-")[0]; // Using the first part of a UUID
          let otp = (await generateOTP(6)).toString();
          console.log("otp before->", otp);

          console.log("password->", password);
          let encrypted_password = await bcrypt.hash(password, 10);

          let access_token = await signToken("player");
          console.log("encrypted_password->", encrypted_password);

          let user_json_data = {
            email: email,
            username: username,
            password: encrypted_password,
            phone: phone_no,
            user_id: user_id,
            otp: otp,
            verified: false,
            access_token: access_token,
          };
          const new_user_data_save = new Users(user_json_data);
          console.log(new_user_data_save);
          await new_user_data_save.save();
          res.status(201).json({
            status: 201,
            success: true,
            message: `user signup successfully :)`,
            user_data: new_user_data_save,
          });
        }
      }
    } catch (err) {
      if (err.errorResponse.code === 11000) {
        res.status(400).json({
          status: 400,
          success: false,
          err: `username already exist please select diffrent username:)`,
        });
      } else {
        console.log("err in catch block", err);
        res.status(400).json({
          status: 400,
          success: false,
          err: `${err}`,
        });
      }
    }
  }
};

const loginWithEmail = async (req, res) => {
  const errors = validationResult(req);
  const email = req.body.email;
  const password = req.body.password;

  if (!errors.isEmpty()) {
    res.status(400).json({
      status: 400,
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      if (password_schema.validate(password) != true) {
        console.log("password is invalid");
        res.status(400).json({
          status: 400,
          success: false,
          message: "Password is Invalid",
        });
      } else {
        Connection(URL);
        const user_detail = await Users.findOne({
          email: email,
        });

        if (!user_detail) {
          console.log("User not found");
          return res.status(404).json({
            status: 404,
            success: false,
            message: "User not found!",
          });
        }

        const isMatch = await bcrypt.compare(password, user_detail.password);

        if (!isMatch) {
          console.log("Password is incorrect.");
          return res.status(400).json({
            status: 400,
            success: false,
            message: "Incorrect password!",
          });
        }

        console.log("Password is correct.");

        let access_token = await signToken(user_detail.role);

        console.log("access_token->", access_token);

        const update_result = await Users.findOneAndUpdate(
          { email: user_detail.email },
          { $set: { access_token } },
          { new: true }
        ).exec();

        if (!update_result) {
          console.log("User not updated!");
          return res.status(400).json({
            status: 400,
            success: false,
            message: "User not updated!",
          });
        }

        user_detail.password = undefined;
        user_detail.otp = undefined;
        user_detail.verified = undefined;
        user_detail.secret = undefined;

        console.log("Successfully logged in", user_detail);
        res.status(200).json({
          status: 200,
          message: "User logged in successfully!",
          data: user_detail,
          access_token: access_token,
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

const loginWithOtpLessAuth = async (req, res) => {
  console.log(otpless_client_Id, otpless_client_Secret);
  // const magicLinkTokens = await otpLessAuthSDK.UserDetail.magicLink(
  //   "+919021303212",
  //   "samsung8353226889@gmail.com",
  //   "https://trustopay-app-backend.onrender.com/api/public/v1/login-with-email",
  //   "SMS",
  //   otpless_client_Id,
  //   otpless_client_Secret,
  //   );
  //   console.log("MagicLink Tokens Details:", magicLinkTokens);
  //  const verifyOTP = await otpLessAuthSDK.UserDetail.verifyCode(455665, "ZCVTB8R24ZTV5UQAT6B0HPFU5LFB52VJ",
  //  "uxlgrfaq65ekn00prq50rkiaxdpxts6c");
  //  console.log(verifyOTP);
  // const userDetail = await otpLessAuthSDK.UserDetail.verifyToken(
  //   '227c06ad8cc34b519564e830f8032b7c',
  //   otpless_client_Id,
  //   otpless_client_Secret
  // );
  // console.log(userDetail);
};
const signupWithOtpLessAuth = async (req, res) => {
  const errors = validationResult(req);
  const email = req.body.email.toLowerCase();
  const phone_no = req.body.phone;

  if (!errors.isEmpty()) {
    res.status(400).json({
      message: "Something went wrong!",
      error: errors,
    });
  } else {
    try {
      Connection(URL);
      const exist_user = await Users.findOne({ email: email });
      console.log("exist user", exist_user);
      if (exist_user) {
        return res.status(401).json({
          status: 401,
          success: false,
          message: `email already exist:(`,
        });
      } else {
        const user_id = uuid.v4().split("-")[0]; // Using the first part of a UUID
        let otp = (await generateOTP(6)).toString();
        console.log("otp before->", otp);

        let access_token = await signToken("player");
    

        let user_json_data = {
          email: email,
          phone: phone_no,
          user_id: user_id,
          otp: otp,
          verified: false,
          access_token: access_token,
        };

        const magicLinkTokens = await otpLessAuthSDK.UserDetail.magicLink(
          `${phone_no}`,
          email,
          "https://verified-true.com",
          "WHATSAPP",
          otpless_client_Id,
          otpless_client_Secret,
          456666
        );
        console.log("MagicLink Tokens Details:", magicLinkTokens);
        if (magicLinkTokens.success) {
          const new_user_data_save = new Users(user_json_data);
          console.log(new_user_data_save);
          await new_user_data_save.save();
          res.status(201).json({
            status: 201,
            success: true,
            message: `user signup successfully :)`,
            user_data: new_user_data_save,
          });
        }
      }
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
module.exports = {
  userSignup,
  loginWithEmail,
  loginWithOtpLessAuth,
  signupWithOtpLessAuth,
};
