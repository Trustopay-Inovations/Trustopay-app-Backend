const { body, param } = require("express-validator");

const emailLoginValidation = [
  body("email").isEmail().withMessage("Valid email is required"),
  body("password").notEmpty().withMessage("Password is required"),
];

const signupValidationForOtpless = [
  body("email").isEmail().withMessage("Valid email is required"),
  body("phone")
    .matches(/^\+\d{10,15}$/)
    .withMessage("Phone number must be in international format"),
  body("password").notEmpty().withMessage("Password is required"),
];

const emailLoginValidationForOtpless = [
  body("email").isEmail().withMessage("Valid email is required"),
];

const otpValidation = [
  body("phone")
    .matches(/^\+\d{10,15}$/)
    .withMessage("Phone number must be in international format"),
  body("country_code").notEmpty().withMessage("Country code is required"),
];

const signupValidationWithTwilio = [
  body("phone")
    .matches(/^\+\d{10,15}$/)
    .withMessage("Phone number must be in international format"),
  body("country_code").notEmpty().withMessage("Country code is required"),
];

const contactNoValidationWithTwilio = [
  body("phone").notEmpty().withMessage("mobile number is required"),
  // body('email')
  // .notEmpty().withMessage('email is required'),
];

const signupValidationWithTextLocalSms = [
  body("phone")
    .matches(/^\+\d{10,15}$/)
    .withMessage("Phone number must be in international format"),
  body("country_code").notEmpty().withMessage("Country code is required"),
];

const emailLoginValidationWithTextLocalSms = [
  body("email").isEmail().withMessage("Valid email is required"),
];

const verifyOTPTwilioValidation = [
  body("otp").notEmpty().withMessage("OTP is required"),
  body("phone")
    .matches(/^\+\d{10,15}$/)
    .withMessage("Phone number must be in international format"),
];

// Validation for Forms
const createFormValidation = [
  body("service_name").notEmpty().withMessage("Service name is required"),
  body("form_data").isArray().withMessage("Form data should be an array"),
];

// Webhook callback validation
const webCallBackHookValidation = [
  body("transaction_id").notEmpty().withMessage("Transaction ID is required"),
  body("status").notEmpty().withMessage("Status is required"),
  body("payment_mode").notEmpty().withMessage("Payment mode is required"),
];

//===================================== private routes validation schema ==================================
const createProjectContractValidation = [
  body("trade_type").notEmpty().withMessage("trade_type is required"),
  body("services").notEmpty().withMessage("services is required"),
  body("project_name").notEmpty().withMessage("project_name is required"),
  body("project_amount").notEmpty().withMessage("project_amount is required"),
  body("project_deadline")
    .notEmpty()
    .withMessage("project_deadline is required"),
  body("receiver").notEmpty().withMessage("receiver is required"),
];

const getAllProjectContractValidation = [];

const updateProjectContractValidation = [
  body("trade_type").notEmpty().withMessage("trade_type is required"),
  body("services").notEmpty().withMessage("services is required"),
  body("project_name").notEmpty().withMessage("project_name is required"),
  body("project_amount").notEmpty().withMessage("project_amount is required"),
  body("project_deadline")
    .notEmpty()
    .withMessage("project_deadline is required"),
  body("receiver").notEmpty().withMessage("receiver is required"),
];

const updateAcceptanceStatusValidation = [
  body("action_type").notEmpty().withMessage("action type is required"),
];

const upiPaymentRequestOfSubspaceValidation = [
  body("phone").notEmpty().withMessage("phone number is required"),
  body("email").notEmpty().withMessage("email is required"),
  body("vpa").notEmpty().withMessage("vpa-id or upi-id is required"),
  body("pan").notEmpty().withMessage("pan number is required"),
  body("purpose").notEmpty().withMessage("purpose is required"),
  body("metadata").notEmpty().withMessage("meta-data should required"),
];

const upiPaymentRequestIntentOfSubspaceValidation = [
  body("phone").notEmpty().withMessage("phone number is required"),
  body("email").notEmpty().withMessage("email is required"),
  body("pan").notEmpty().withMessage("pan number is required"),
  body("purpose").notEmpty().withMessage("purpose is required"),
  body("metadata").notEmpty().withMessage("meta-data should required"),
];

const bankPayoutRequestOfSubspaceValidation = [
  param("contract_id")
    .notEmpty()
    .withMessage("contract-id is required")
    .isMongoId()
    .withMessage("Contract ID must be a valid MongoDB ObjectId"),
  body("phone").notEmpty().withMessage("phone number is required"),
  body("email").notEmpty().withMessage("email is required"),
  body("bankAccountNumber")
    .notEmpty()
    .withMessage("bank-account number is required"),
  body("bankIFSC").notEmpty().withMessage("bank-IFSC number is required"),
  body("pan").notEmpty().withMessage("pan number is required"),
  body("purpose").notEmpty().withMessage("purpose is required"),
  body("amount").notEmpty().withMessage("amount is required"),
  body("metadata").notEmpty().withMessage("meta-data should required"),
];

const updatedSellerDeliveredProjectValidation = [
  param("contract_id")
    .notEmpty()
    .withMessage("contract-id is required")
    .isMongoId()
    .withMessage("Contract ID must be a valid MongoDB ObjectId"),
  body("action_type").notEmpty().withMessage("action type is required"),
];

const updateBuyerConfirmDeliveryValidation = [
  param("contract_id")
    .notEmpty()
    .withMessage("contract-id is required")
    .isMongoId()
    .withMessage("Contract ID must be a valid MongoDB ObjectId"),
  body("action_type").notEmpty().withMessage("action type is required"),
];

const fetchOneUserValidation = [
  param("phone")
    .notEmpty()
    .withMessage("ID is required")
    .isInt()
    .withMessage("ID must be an integer"),
  param("phone") // Validate the 'phone Number' parameter from the URL
    .matches(/^\+\d{10,15}$/)
    .withMessage(
      "Phone number must be in international format, e.g., +919123456789"
    )
    .notEmpty()
    .withMessage("Phone number is required"),
];

const verifyPaymentStatusValidation = [
  param("contract_id")
    .notEmpty()
    .withMessage("contract-id is required")
    .isMongoId()
    .withMessage("Contract ID must be a valid MongoDB ObjectId"),
  body("payment_id").notEmpty().withMessage("payment_id is required"),
];

const fetchBankAccountValidation = [
  param("user_id")
    .notEmpty()
    .withMessage("user-id is required")
    .isMongoId()
    .withMessage("User ID must be a valid MongoDB ObjectId"),
];

const addBankAccountValidation = [
  param("user_id")
    .notEmpty()
    .withMessage("user-id is required")
    .isMongoId()
    .withMessage("User ID must be a valid MongoDB ObjectId"),
  body("bank_account_number")
    .notEmpty()
    .withMessage("Bank Account Number is required"),
  body("bank_ifsc_number").notEmpty().withMessage("Bank IFSC is required"),
];

const updatePayoutRequestValidation = [
  param("contract_id")
    .notEmpty()
    .withMessage("contract id is required")
    .isMongoId()
    .withMessage("Contract ID must be a valid MongoDB ObjectId"),
  body("bank_id").notEmpty().withMessage("Bank Account ID is required"),
  body("user_id").notEmpty().withMessage("User-ID is required"),
];

const fetchTransactionRecordHistoryValidation = [
  param("user_id")
    .notEmpty()
    .withMessage("User id is required")
    .isMongoId()
    .withMessage("User ID must be a valid MongoDB ObjectId"),
];

const addFcmTokenValidation = [
  param("user_id")
    .notEmpty()
    .withMessage("User id is required")
    .isMongoId()
    .withMessage("User ID must be a valid MongoDB ObjectId"),
];

module.exports = {
  createProjectContractValidation,
  getAllProjectContractValidation,
  updateProjectContractValidation,
  updateAcceptanceStatusValidation,
  upiPaymentRequestOfSubspaceValidation,
  upiPaymentRequestIntentOfSubspaceValidation,
  bankPayoutRequestOfSubspaceValidation,
  updatedSellerDeliveredProjectValidation,
  updateBuyerConfirmDeliveryValidation,
  fetchOneUserValidation,
  verifyPaymentStatusValidation,
  fetchBankAccountValidation,
  addBankAccountValidation,
  updatePayoutRequestValidation,
  fetchTransactionRecordHistoryValidation,
  addFcmTokenValidation,

  emailLoginValidation,
  signupValidationForOtpless,
  emailLoginValidationForOtpless,
  otpValidation,
  signupValidationWithTwilio,
  verifyOTPTwilioValidation,
  signupValidationWithTextLocalSms,
  emailLoginValidationWithTextLocalSms,
  verifyOTPTwilioValidation,
  createFormValidation,
  webCallBackHookValidation,
  contactNoValidationWithTwilio,
};
