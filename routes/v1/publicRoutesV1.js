const express = require("express");
const router = express.Router();

const { body } = require("express-validator");
const  { userSignupFromFastTwoSms, loginWithFastTwoSms, verifyOtpWithFastTwoSms}  = require("../../controller/auth_controller");

const signupValidationWithTwilio = [
    body('phone')
    .notEmpty().withMessage('mobile no is required'),
    body('username')
    .notEmpty().withMessage('username is required'),
    body('email')
    .notEmpty().withMessage('email is required'),
    body('email')
    .isEmail().withMessage('email is invalid')
    // body('password')
    // .notEmpty().withMessage('password is required'),
  ];

  const emailLoginValidationWithTwilio = [
    body('phone')
    .notEmpty().withMessage('mobile number is required')
    // body('email')
    // .notEmpty().withMessage('email is required'),
  ];
  
  const verifyOTPTwilioValidation = [
    body('otp')
    .notEmpty().withMessage('OTP is required'),
    body('phone')
    .notEmpty().withMessage('mobile number is required')
]

//FAST-TWO-SMS-DLT-API
router.post('/signup-with-twilio',signupValidationWithTwilio,userSignupFromFastTwoSms) ;
router.post('/login-with-twilio',emailLoginValidationWithTwilio,loginWithFastTwoSms );
router.post('/verify-otp-twilio',verifyOTPTwilioValidation,verifyOtpWithFastTwoSms);

module.exports = router;