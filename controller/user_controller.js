const { Connection, Disconnection } = require("../database/connect");
const URL = process.env.MONGO_CONN;
const { Users } = require("../model/UserSchema");
const { validationResult } = require("express-validator");
const passwordValidator = require("password-validator");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const uuid = require('uuid');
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
          status:400,
          success:false,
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
            user_id:user_id,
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
      if(err.errorResponse.code === 11000){
        res.status(400).json({
          status: 400,
          success: false,
          err: `username already exist please select diffrent username:)`,
        });
      }else{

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
          success:false,
          message: "Password is Invalid",
        });
      } else {
        Connection(URL)
        const user_detail =await Users.findOne(
          {
            email: email,
          },
          // async function (user_error, user_result) {
          //   if (user_error) {
          //     console.log("user not found");
          //     res.status(404).json({
          //       status: 404,
          //       message: "User Not Found",
          //       error: user_error,
          //     });
          //   } else {
          //     // console.log('user_result123->', user_result);
          //     if (user_result == null) {
          //       console.log("user not found");
          //       res.status(404).json({
          //         status: 404,
          //         success:false,
          //         message: "User not found!",
          //       });
          //     } else {
          //       bcrypt.compare(
          //         password,
          //         user_result.password,
          //         async (err, result) => {
          //           if (err) {
          //             console.error("Password comparison error:", err);
          //             res.status(400).json({
          //               status: 400,
          //               success:false,
          //               message: "Something went wrong!",
          //               error: err,
          //             });
          //           }

          //           if (result) {
          //             // Passwords match, allow access
          //             console.log("Password is correct.");

          //             let access_token = await signToken(user_result.role);

          //             console.log("access_token->", access_token);

          //             Users.findOneAndUpdate(
          //               { email: user_result.email },
          //               { $set: { access_token } },
          //               function (update_error, update_result) {
          //                 if (update_error) {
          //                   console.log("708");
          //                   res.status(400).json({
          //                     status: 400,
          //                     success:false,
          //                     message: `Something went wrong==> ${update_error}`,
          //                     error: update_error,
          //                   });
          //                 } else {
          //                   if (update_result == null) {
          //                     console.log("716");
          //                     res.status(400).json({
          //                       status: 400,
          //                       success:false,
          //                       message: "User not updated!",
          //                     });
          //                   } else {
          //                     user_result.password = undefined;
          //                     user_result.otp = undefined;
          //                     user_result.verified = undefined;
          //                     user_result.secret = undefined;

          //                     console.log("successfully login", user_result);
          //                     res.status(200).json({
          //                       status: 200,
          //                       message: "User logged in successfully!",
          //                       data: user_result,
          //                       access_token: access_token,
          //                     });
          //                   }
          //                 }
          //               }
          //             );
          //           } else {
          //             // Passwords do not match, deny access
          //             console.log("Password is incorrect.");
          //             res.status(400).json({
          //               status: 400,
          //               success:false,
          //               message: "Incorrect password!",
          //             });
          //           }
          //         }
          //       );
          //     }
          //   }
          // }
        );
        if(user_detail ){
          // bcrypt.compare(
            //         password,
            //         user_result.password,
            //         async (err, result) => {
            //           if (err) {
            //             console.error("Password comparison error:", err);
            //             res.status(400).json({
            //               status: 400,
            //               success:false,
            //               message: "Something went wrong!",
            //               error: err,
            //             });
            //           }
  
            //           if (result) {
            //             // Passwords match, allow access
            //             console.log("Password is correct.");
  
            //             let access_token = await signToken(user_result.role);
  
            //             console.log("access_token->", access_token);
  
            //             Users.findOneAndUpdate(
            //               { email: user_result.email },
            //               { $set: { access_token } },
            //               function (update_error, update_result) {
            //                 if (update_error) {
            //                   console.log("708");
            //                   res.status(400).json({
            //                     status: 400,
            //                     success:false,
            //                     message: `Something went wrong==> ${update_error}`,
            //                     error: update_error,
            //                   });
            //                 } else {
            //                   if (update_result == null) {
            //                     console.log("716");
            //                     res.status(400).json({
            //                       status: 400,
            //                       success:false,
            //                       message: "User not updated!",
            //                     });
            //                   } else {
            //                     user_result.password = undefined;
            //                     user_result.otp = undefined;
            //                     user_result.verified = undefined;
            //                     user_result.secret = undefined;
  
            //                     console.log("successfully login", user_result);
            //                     res.status(200).json({
            //                       status: 200,
            //                       message: "User logged in successfully!",
            //                       data: user_result,
            //                       access_token: access_token,
            //                     });
            //                   }
            //                 }
            //               }
            //             );
            //           } else {
            //             // Passwords do not match, deny access
            //             console.log("Password is incorrect.");
            //             res.status(400).json({
            //               status: 400,
            //               success:false,
            //               message: "Incorrect password!",
            //             });
            //           }
            //         }
            //       );
            //     }
            //   }
            // }
        }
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

module.exports = { userSignup, loginWithEmail };
