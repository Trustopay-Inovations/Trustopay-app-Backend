const express = require("express");
const router = express.Router();

const {
  userSignup,
  loginWithEmail,
  loginWithOtpLessAuth,
  signupWithOtpLessAuth,
  sendOtpTwilio,
  verifyOtpTwilio,
  userSignupFromTwilio,
  loginWithTwilio,
  userSignupFromTextLocalSms,
  loginWithTextLocalSms,
  verifyOtpTextLocalSms,
} = require("../../controller/auth_controller");
const { getContractForm } = require("../../controller/contract_controller");
const { createForm, getForm } = require("../../controller/forms_controller");
const { webCallBackHook } = require("../../controller/payment_controller");
const {
  emailLoginValidation,
  signupValidationForOtpless,
  emailLoginValidationForOtpless,
  otpValidation,
  signupValidationWithTwilio,
  emailLoginValidationWithTwilio,
  verifyOTPTwilioValidation,
  signupValidationWithTextLocalSms,
  emailLoginValidationWithTextLocalSms,
  createFormValidation,
  webCallBackHookValidation,
} = require("../../validator/ReqBodyValidations"); // Import validation schemas

router.post("/login-with-email", emailLoginValidation, loginWithEmail);

router.post(
  "/otpless-signup",
  signupValidationForOtpless,
  signupWithOtpLessAuth
);
router.get(
  "/otpless-login",
  emailLoginValidationForOtpless,
  loginWithOtpLessAuth
);

router.post("/send-otp-twilio", otpValidation, sendOtpTwilio);
router.post(
  "/signup-with-twilio",
  signupValidationWithTwilio,
  userSignupFromTextLocalSms
);
router.post(
  "/login-with-twilio",
  emailLoginValidationWithTwilio,
  loginWithTextLocalSms
);
router.post(
  "/verify-otp-twilio",
  verifyOTPTwilioValidation,
  verifyOtpTextLocalSms
);

router.post("/create-form", createForm);
router.get("/fetch-form/:service_name", getForm);
router.post("/web-callback-hook", webCallBackHook);

module.exports = router;
