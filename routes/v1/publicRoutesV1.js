const express = require("express");
const router = express.Router();

const { body } = require("express-validator");
const  {userSignup,loginWithEmail,loginWithOtpLessAuth,signupWithOtpLessAuth,sendOtpTwilio, verifyOtpTwilio, userSignupFromTwilio, loginWithTwilio, userSignupFromTextLocalSms, loginWithTextLocalSms, verifyOtpTextLocalSms,userSignupFromFastTwoSms, loginWithFastTwoSms, verifyOtpWithFastTwoSms}  = require("../../controller/auth_controller");
const { getContractForm, testingContractWithOpenSeaAi } = require("../../controller/contract_controller");
const { createForm, getForm } = require("../../controller/forms_controller");
const { webCallBackHook } = require("../../controller/payment_controller");


const emailLoginValidation = [
    body('email')
    .notEmpty().withMessage('email is required'),
    body('password')
    .notEmpty().withMessage('password is required')
  ];
const getUserValidation = [
    body("user_id").notEmpty().withMessage("user_id is required"),
    body("wallet_address").notEmpty().withMessage("wallet_address is required"),
  ];
const otpValidation = [
    body('phone')
    .notEmpty().withMessage('Mobile number is required'),
  ];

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

  const signupValidationForOtpless = [
    body('email')
    .notEmpty().withMessage('email is required'),
    body('email')
    .isEmail().withMessage('email is invalid'),
    body('phone')
    .notEmpty().withMessage('mobile no is required'),
    body('phone')
    .isMobilePhone().withMessage('mobile no is invalid'),
  ];

  const emailLoginValidationForOtpless = [
    body('email')
    .notEmpty().withMessage('email is required'),
    body('phone')
    .notEmpty().withMessage('phone is required')
  ];

  const emailLoginValidationWithTwilio = [
    body('phone')
    .notEmpty().withMessage('mobile number is required')
    // body('email')
    // .notEmpty().withMessage('email is required'),
  ];
  
const verifyOTPValidation = [
    body('otp')
    .notEmpty().withMessage('OTP is required'),
    body('email')
    .notEmpty().withMessage('email is required'),
    body('email')
    .isEmail().withMessage('email is invalid')
  ]
  
  const verifyResetPasswordCodeValidation = [
    body('otp')
    .notEmpty().withMessage('OTP is required'),
    body('email')
    .notEmpty().withMessage('email is required'),
    body('email')
    .isEmail().withMessage('email is invalid')
  ]
  
  const forgotPasswordValidation = [
    body('email')
    .notEmpty().withMessage('email is required'),
    body('email')
    .isEmail().withMessage('email is invalid')
  ]
  
  const resetPasswordValidation = [
    body('email')
    .notEmpty().withMessage('email is required'),
    body('email')
    .isEmail().withMessage('email is invalid'),
    body('password')
    .notEmpty().withMessage('password is required'),
  ]
  
  const verifyOTPTwilioValidation = [
    body('otp')
    .notEmpty().withMessage('OTP is required'),
    body('phone')
    .notEmpty().withMessage('mobile number is required')
]



// router.post("/signup",userSignup);
// router.post('/login-with-email',emailLoginValidation, loginWithEmail);

//OTPLESS API
router.post("/otpless-signup", signupValidationForOtpless,signupWithOtpLessAuth);
router.get('/otpless-login',emailLoginValidationForOtpless,loginWithOtpLessAuth);

//send-otp
// router.post('/send-otp-twilio',otpValidation,sendOtpTwilio) ;
// router.post('/verify-otp-twilio',verifyOTPTwilioValidation,verifyOtpTwilio) 


//TWILIO-API's send-otp-signup and login through twilio
// router.post('/signup-with-twilio',signupValidationWithTwilio,userSignupFromTwilio) ;
// router.post('/login-with-twilio',emailLoginValidationWithTwilio, loginWithTwilio);
// router.post('/verify-otp-twilio',verifyOTPTwilioValidation,verifyOtpTwilio);


//TEXT-LOCAL-SMS-API
// router.post('/signup-with-twilio',signupValidationWithTwilio,userSignupFromTextLocalSms) ;
// router.post('/login-with-twilio',emailLoginValidationWithTwilio, loginWithTextLocalSms);
// router.post('/verify-otp-twilio',verifyOTPTwilioValidation,verifyOtpTextLocalSms);

//FAST-TWO-SMS-DLT-API
router.post('/signup-with-twilio',signupValidationWithTwilio,userSignupFromFastTwoSms) ;
router.post('/login-with-twilio',emailLoginValidationWithTwilio,loginWithFastTwoSms );
router.post('/verify-otp-twilio',verifyOTPTwilioValidation,verifyOtpWithFastTwoSms);


router.post('/create-form',createForm);
router.get('/fetch-form/:service_name',getForm);
// router.post('/verify-otp',verifyOTPValidation, verifyOTP);

// router.post('/verify-reset-password-code',verifyResetPasswordCodeValidation, verifyResetPasswordCode);

// router.post('/forgot-password',forgotPasswordValidation, newForgotPassword)
// router.post('/reset-password',resetPasswordValidation, newResetPassword)
router.post('/web-callback-hook',webCallBackHook);
router.post('/test-opensea-ai',testingContractWithOpenSeaAi)

module.exports = router;
