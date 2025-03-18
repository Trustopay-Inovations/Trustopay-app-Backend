const express = require("express");
const router = express.Router();
const { body, param } = require("express-validator");
const { verifyAccessToken } = require("../../middleware/config");
const { customRole } = require("../../middleware/users");

// Import only used controllers
const {
  getProjectContractFromParams,
  getAllProjectContractWithRespectToUser,
  getAllProjectContractWithRespectToReceiver,
  updateContractAcceptanceStatus,
  milestoneContractWithAi,
} = require("../../controller/contract_controller");

const {
  fetchUserData,
  fetchOneUser,
  addBankAccount,
  fetchBankAccount,
  sendOtpAadharKyc,
  verifyOtpAadharKyc,
  fetchPanDetailsKyc,
  addFcmToken,
} = require("../../controller/user_controller");

const {
  sendUPIPaymentRequestOfSubspace,
  checkUPIPaymentStatus,
  sendUPIPaymentRequestIntentOfSubspace,
} = require("../../controller/payment_controller");

const { 
  fetchContractsFromAdmin, 
  createContractFromAdmin, 
  updateContractFromAdmin, 
  deleteContractFromAdmin
} = require('../../controller/admin_controller');

const { 
  milestoneUpdateJainish,
  milestoneContractCreate, 
  getContractWithMilestones, 
  updateMilestoneAchievement,
  get_milestone_contracts
} = require("../../controller/milestone_controller");

const { getChatList } = require('../../controller/chatlist_controller');

/**
 * Validation Schemas
 */
const validations = {
  contract: {
    update: [
      body("trade_type").notEmpty().withMessage("trade_type is required"),
      body("services").notEmpty().withMessage("services is required"),
      body("project_name").notEmpty().withMessage("project_name is required"),
      body("project_amount").notEmpty().withMessage("project_amount is required"),
      body("project_deadline").notEmpty().withMessage("project_deadline is required"),
      body("receiver").notEmpty().withMessage("receiver is required"),
    ]
  },
  milestone: {
    achievement: [
      param('milestone_id')
      .notEmpty()
      .withMessage("milestone id is required in the params")
      .isMongoId()
      .withMessage("Milestone ID must be a valid MongoDB ObjectId"),
      body("operation").notEmpty().withMessage("Operation should be DELIVERED or CONFIRMED or RELEASE_PAYMENT")
      .isIn(["DELIVERED", "CONFIRMED", "RELEASE_PAYMENT"]).withMessage("Operation must be one of: DELIVERED, CONFIRMED, RELEASE_PAYMENT"),
    ]
  },
  user: {
    fetch: [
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
    ]
  },
  bank: {
    fetch: [
      param("user_id")
        .notEmpty()
        .withMessage("user-id is required")
        .isMongoId()
        .withMessage("User ID must be a valid MongoDB ObjectId")
    ],
    add: [
      param("user_id")
      .notEmpty()
      .withMessage("user-id is required")
      .isMongoId()
      .withMessage("User ID must be a valid MongoDB ObjectId"),
      body("bank_account_number").notEmpty().withMessage("Bank Account Number is required"),
      body("bank_ifsc_number").notEmpty().withMessage("Bank IFSC is required"),
    ]
  },
  token: {
    add: [
      param("user_id")
      .notEmpty()
      .withMessage("User id is required")
      .isMongoId()
      .withMessage("User ID must be a valid MongoDB ObjectId"),
    ]
  },
  payment: {
    status: [
      param("contract_id")
        .notEmpty()
        .withMessage("contract-id is required")
        .isMongoId()
        .withMessage("Contract ID must be a valid MongoDB ObjectId"),
      body("payment_id").notEmpty().withMessage("payment_id is required"),
    ]
  },
};

/**
 * Contract Routes
 */
router.post('/generate-milestone-contract-with-ai', verifyAccessToken, customRole("admin", "personal"), milestoneContractWithAi);
router.get("/get-all-contract-user/:id", verifyAccessToken, customRole("admin", "personal"), getAllProjectContractWithRespectToUser);
router.get("/get-all-contract-user-receiver/:id", verifyAccessToken, customRole("admin", "personal"), getAllProjectContractWithRespectToReceiver);
router.get("/get-contract-details/:id", verifyAccessToken, customRole("admin", "personal"), getProjectContractFromParams);
router.patch("/action-update-contract/:id", validations.contract.update, verifyAccessToken, customRole("admin", "personal"), updateContractAcceptanceStatus);

/**
 * Milestone Routes
 */
router.get("/get-milestone-contracts", verifyAccessToken, customRole("admin", "personal"), get_milestone_contracts);
router.post('/create-milestone-contract/:sender_id', verifyAccessToken, customRole("admin", "personal"), milestoneContractCreate);
router.patch('/update-milestone-jainish/:contract_id', verifyAccessToken, customRole("admin", "personal"), milestoneUpdateJainish);
router.get('/get-contract-with-milstone/:contract_id', verifyAccessToken, customRole("admin", "personal"), getContractWithMilestones);
router.patch("/update-milestone-achievement/:milestone_id", validations.milestone.achievement, verifyAccessToken, customRole("admin", "personal"), updateMilestoneAchievement);

/**
 * User Routes
 */
router.get("/fetch-one-user/:phone", validations.user.fetch, verifyAccessToken, customRole("admin", "personal"), fetchOneUser);
router.get("/get-user-data/:id", verifyAccessToken, customRole("admin", "personal"), fetchUserData);
router.get("/fetch-bank-account/:user_id", validations.bank.fetch, verifyAccessToken, customRole("admin", "personal"), fetchBankAccount);
router.patch("/add-bank-account/:user_id", validations.bank.add, verifyAccessToken, customRole("admin", "personal"), addBankAccount);
router.patch("/add-fcm-token/:user_id", validations.token.add, verifyAccessToken, customRole("admin", "personal"), addFcmToken);

/**
 * Payment Routes
 */
router.post("/upi-payment-request/:contract_id", verifyAccessToken, customRole("admin", "personal"), sendUPIPaymentRequestOfSubspace);
router.post("/upi-payment-request-intent/:contract_id", verifyAccessToken, customRole("admin", "personal"), sendUPIPaymentRequestIntentOfSubspace);
router.patch("/check-payment-status/:contract_id", validations.payment.status, verifyAccessToken, customRole("admin", "personal"), checkUPIPaymentStatus);

/**
 * KYC Routes
 */
router.get('/send-aadhar-otp/:user_id', verifyAccessToken, customRole('admin', 'personal'), sendOtpAadharKyc);
router.get('/verify-aadhar-otp/:user_id', verifyAccessToken, customRole('admin', 'personal'), verifyOtpAadharKyc);
router.get('/fetch-pan-card-details/:user_id', verifyAccessToken, customRole('admin', 'personal'), fetchPanDetailsKyc);

/**
 * Admin Routes
 */
router.get('/contract-fetch-from-admin-level', verifyAccessToken, customRole("admin"), fetchContractsFromAdmin);
router.post('/contract-create-from-admin-level', verifyAccessToken, customRole("admin"), createContractFromAdmin);
router.patch('/contract-update-from-admin-level', verifyAccessToken, customRole("admin"), updateContractFromAdmin);
router.delete('/contract-delete-from-admin-level', verifyAccessToken, customRole("admin"), deleteContractFromAdmin);

/**
 * Chat Routes
 */
router.get('/chat-list', verifyAccessToken, customRole("admin", "personal"), getChatList);

module.exports = router;