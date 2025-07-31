const express = require("express");
const router = express.Router();
const { body, param } = require("express-validator");
const { verifyAccessToken, iplocking } = require("../../middleware/config");
const { customRole } = require("../../middleware/users");

// Import controllers
const contractController = require("../../controller/contract_controller");
const userController = require("../../controller/user_controller");
const paymentController = require("../../controller/payment_controller");
const milestoneController = require("../../controller/milestone_controller");
const chatlistController = require("../../controller/chatlist_controller");
const createListing = require("../../controller/listing_controller");
const callback = require("../../controller/callback_controller");
const {
  getNotificationsForUser,
} = require("../../controller/notification_controller");
const {
  payinWebhookSubpaisa,
} = require("../../controller/sabpaisa_payment_controller");
//const adminController = require('../../controller/admin_controller');

// Validation Schemas
const validations = {
  contract: {
    update: [
      body("trade_type").notEmpty().withMessage("trade_type is required"),
      body("services").notEmpty().withMessage("services is required"),
      body("project_name").notEmpty().withMessage("project_name is required"),
      body("project_amount")
        .notEmpty()
        .withMessage("project_amount is required"),
      body("project_deadline")
        .notEmpty()
        .withMessage("project_deadline is required"),
      body("receiver").notEmpty().withMessage("receiver is required"),
    ],
    accept: [
      param("id")
        .notEmpty()
        .withMessage("id is required in the params")
        .isMongoId()
        .withMessage("ID must be a valid MongoDB ObjectId"),
      body("action_type")
        .notEmpty()
        .withMessage("contract_id is required")
        .isIn(["DECLINED", "ACCEPTED"])
        .withMessage("action_type must be one of: DECLINED, ACCEPTED"),
    ],
  },
  milestone: {
    achievement: [
      param("milestone_id")
        .notEmpty()
        .withMessage("milestone id is required in the params")
        .isMongoId()
        .withMessage("Milestone ID must be a valid MongoDB ObjectId"),
      body("operation")
        .notEmpty()
        .withMessage(
          "Operation should be DELIVERED or CONFIRMED or RELEASE_PAYMENT"
        )
        .isIn(["DELIVERED", "CONFIRMED", "RELEASE_PAYMENT"])
        .withMessage(
          "Operation must be one of: DELIVERED, CONFIRMED, RELEASE_PAYMENT"
        ),
    ],
  },
  user: {
    fetch: [
      param("phone")
        .notEmpty()
        .withMessage("ID is required")
        .isInt()
        .withMessage("ID must be an integer"),
      param("phone")
        .matches(/^\+\d{10,15}$/)
        .withMessage(
          "Phone number must be in international format, e.g., +919123456789"
        )
        .notEmpty()
        .withMessage("Phone number is required"),
    ],
  },
  bank: {
    fetch: [
      param("user_id")
        .notEmpty()
        .withMessage("user-id is required")
        .isMongoId()
        .withMessage("User ID must be a valid MongoDB ObjectId"),
    ],
    add: [
      param("user_id")
        .notEmpty()
        .withMessage("user-id is required")
        .isMongoId()
        .withMessage("User ID must be a valid MongoDB ObjectId"),
      body("bank_account_number")
        .notEmpty()
        .withMessage("Bank Account Number is required"),
      body("bank_ifsc_number").notEmpty().withMessage("Bank IFSC is required"),
    ],
  },
  token: {
    add: [
      param("user_id")
        .notEmpty()
        .withMessage("User id is required")
        .isMongoId()
        .withMessage("User ID must be a valid MongoDB ObjectId"),
    ],
  },
  payment: {
    status: [
      param("contract_id")
        .notEmpty()
        .withMessage("contract-id is required")
        .isMongoId()
        .withMessage("Contract ID must be a valid MongoDB ObjectId"),
      body("payment_id").notEmpty().withMessage("payment_id is required"),
    ],
  },
  transactionHistory: [
    param("user_id")
      .notEmpty()
      .withMessage("User id is required")
      .isMongoId()
      .withMessage("User ID must be a valid MongoDB ObjectId"),
  ],
};

// Contract Routes

router.post(
  "/generate-milestone-contract-with-ai",
  verifyAccessToken,
  customRole("admin", "personal"),
  contractController.milestoneContractWithAi
);
// add user auth beacause only reciver can update the contract
router.patch(
  "/action-update-contract/:id",
  validations.contract.accept,
  verifyAccessToken,
  customRole("admin", "personal"),
  contractController.updateContractAcceptanceStatus
);

// Milestone Routes

// router.get("/get-milestone-contracts", verifyAccessToken, customRole("admin", "personal"), milestoneController.get_milestone_contracts);
router.get(
  "/get-milestone-contracts-user",
  verifyAccessToken,
  customRole("admin", "personal"),
  milestoneController.get_milestone_contracts_users
);
router.post(
  "/create-milestone-contract/:sender_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  milestoneController.milestoneContractCreate
);
router.patch(
  "/update-milestone/:contract_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  milestoneController.milestoneUpdate
);
router.get(
  "/get-contract-with-milstone/:contract_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  milestoneController.getContractWithMilestones
);
router.post(
  "/get-contract-between-two-users",
  verifyAccessToken,
  customRole("admin", "personal"),
  milestoneController.getContractsBetweenUsers
);

// User Routes
router.get(
  "/fetch-one-user/:phone",
  validations.user.fetch,
  verifyAccessToken,
  customRole("admin", "personal"),
  userController.fetchOneUser
);
router.get(
  "/get-user-data/:id",
  verifyAccessToken,
  customRole("admin", "personal"),
  userController.fetchUserData
);
router.get(
  "/fetch-bank-account/:user_id",
  validations.bank.fetch,
  verifyAccessToken,
  customRole("admin", "personal"),
  userController.fetchBankAccount
);
router.patch(
  "/add-bank-account/:user_id",
  validations.bank.add,
  verifyAccessToken,
  customRole("admin", "personal"),
  userController.addBankAccount
);
router.patch(
  "/add-fcm-token/:user_id",
  validations.token.add,
  verifyAccessToken,
  customRole("admin", "personal"),
  userController.addFcmToken
);

// Payment Routes
router.post(
  "/upi-payment-request/:contract_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  paymentController.sendUPIPaymentRequestOfSubspace
);
router.post(
  "/upi-payment-request-intent/:contract_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  paymentController.sendUPIPaymentRequestIntentOfSubspace
);
router.patch(
  "/check-payment-status/:contract_id",
  validations.payment.status,
  verifyAccessToken,
  customRole("admin", "personal"),
  paymentController.checkUPIPaymentStatus
);
router.get(
  "/get-transaction-history-data/:user_id",
  validations.transactionHistory,
  verifyAccessToken,
  customRole("admin", "personal"),
  userController.fetchUserTransactionRecordHistory
);

// KYC Routes
router.get(
  "/send-aadhar-otp/:user_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  userController.sendOtpAadharKyc
);
router.get(
  "/verify-aadhar-otp/:user_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  userController.verifyOtpAadharKyc
);
router.get(
  "/fetch-pan-card-details/:user_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  userController.fetchPanDetailsKyc
);

// Account Related Routes
router.delete(
  "/delete-user-account",
  verifyAccessToken,
  customRole("admin", "personal"),
  userController.deleteUserAccount
);

// Admin Routes
// router.get('/contract-fetch-from-admin-level', verifyAccessToken, customRole("admin"), adminController.fetchContractsFromAdmin);
// router.post('/contract-create-from-admin-level', verifyAccessToken, customRole("admin"), adminController.createContractFromAdmin);
// router.patch('/contract-update-from-admin-level', verifyAccessToken, customRole("admin"), adminController.updateContractFromAdmin);
// router.delete('/contract-delete-from-admin-level', verifyAccessToken, customRole("admin"), adminController.deleteContractFromAdmin);

// Chat Routes
router.get(
  "/chat-list",
  verifyAccessToken,
  customRole("admin", "personal"),
  chatlistController.getChatList
);

//notification routes
router.get(
  "/get-notification",
  verifyAccessToken,
  customRole("admin", "personal"),
  getNotificationsForUser
);

// Callbacks
// with neo IP
router.post("/callback-notify", iplocking, callback.notifyCallback);
router.post("/callback-validate", iplocking, callback.validateCallback);

//sabpaisa webhook endpoint
router.post("/webhook/response", payinWebhookSubpaisa);

// Listing Routes

// POST /api/private/v1/create-listing - To create a new listing
router.post(
  "/create-listing",
  verifyAccessToken,
  customRole("admin", "personal"),
  createListing.createListing
);

module.exports = router;
