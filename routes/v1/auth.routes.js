const express = require("express");
const router = express.Router();

const {
  loginWithEmail,
  loginWithOtpLessAuth,
  signupWithOtpLessAuth,
  sendOtpTwilio,
  userSignupFromTextLocalSms,
  loginWithTextLocalSms,
  verifyOtpTextLocalSms,
} = require("../../controller/auth_controller");
const {
  emailLoginValidation,
  signupValidationForOtpless,
  emailLoginValidationForOtpless,
  otpValidation,
  signupValidationWithTwilio,
  emailLoginValidationWithTwilio,
  contactNoValidationWithTwilio,
  verifyOTPTwilioValidation,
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
  contactNoValidationWithTwilio,
  loginWithTextLocalSms
);
router.post(
  "/verify-otp-twilio",
  verifyOTPTwilioValidation,
  verifyOtpTextLocalSms
);

module.exports = router;
