const express = require("express");
const router = express.Router();
const { body } = require("express-validator");
const authController = require("../../controller/auth_controller");
const formsController = require("../../controller/form_controller");
const adminController = require("../../controller/admin_panel");

// Validation Schemas
const validations = {
  signup: [
    body('phone').notEmpty().withMessage('mobile no is required'),
    body('username').notEmpty().withMessage('username is required'),
    body('email').notEmpty().withMessage('email is required').isEmail().withMessage('email is invalid')
  ],
  login: [
    body('phone').notEmpty().withMessage('mobile number is required')
  ],
  verifyOTP: [
    body('otp').notEmpty().withMessage('OTP is required'),
    body('phone').notEmpty().withMessage('mobile number is required')
  ]
};

// Auth Routes - Fast Two SMS
router.post('/signup-with-twilio', validations.signup, authController.userSignupFromFastTwoSms);
router.post('/login-with-twilio', validations.login, authController.loginWithFastTwoSms);
router.post('/verify-otp-twilio', validations.verifyOTP, authController.verifyOtpWithFastTwoSms);
router.post('/version-verify' , authController.versionVerify);

// Form Routes
router.post('/create-form', formsController.createForm);
router.get('/fetch-form/:service_name', formsController.getForm);


// Admin Panel Routes

// Give Login Access Token for Admin Data
router.post("/admin-data-token",adminController.giveAccessToken);


module.exports = router;