const express = require("express");
const router = express.Router();

const { body, param } = require("express-validator");

const {
  createContract,
  getAllContract,
  updateContract,
  deleteContract,
  projectContractCreate,
  getProjectContractFromParams,
  getAllProjectContractWithRespectToUser,
  getAllProjectContractWithRespectToReceiver,
  updateProjectContractWithRespectToUser,
  updateContractAcceptanceStatus,
  updateSellerDeliveredProject,
  updateBuyerConfirmDeliveredProject,
  generateContractWithOpenSeaAi,
  getContractBwtweebUsers,
  createContractWitMilestones,
} = require("../../controller/contract_controller");
const { verifyAccessToken } = require("../../middleware/config");
const { customRole } = require("../../middleware/authorization.middleware");
const { verifyOtpTwilio } = require("../../controller/auth_controller");
const {
  fetchAllUsers,
  fetchUserData,
  fetchOneUser,
  addBankAccount,
  fetchBankAccount,
  fetchUserTransactionRecordHistory,
  sendOtpAadharKyc,
  verifyOtpAadharKyc,
  fetchPanDetailsKyc,
  addFcmToken,
  fetchUserProfile,
} = require("../../controller/user_controller");
const {
  sendUPIPaymentRequestOfSubspace,
  sendBankPayoutRequest,
  webCallBackHook,
  checkUPIPaymentStatus,
  updatePayoutRequestFromUser,
  updateStatusOfPayout,
  sendUPIPaymentRequestIntentOfSubspace,
} = require("../../controller/payment_controller");

const {
  paymentFromAdminToUserForPayout,
  fetchContractsFromAdmin,
  createContractFromAdmin,
  updateContractFromAdmin,
  deleteContractFromAdmin,
} = require("../../controller/admin_controller");

const createContractWithMilestoneValidation = [
  body("trade_type")
    .notEmpty()
    .withMessage("trade_type is required")
    .isIn(["buying", "selling"])
    .withMessage("trade_type must be either 'buying' or 'selling'"),

  body("services")
    .notEmpty()
    .withMessage("services is required")
    .isLength({ min: 3, max: 100 })
    .withMessage("services must be between 3 and 100 characters"),

  body("project_name")
    .notEmpty()
    .withMessage("project_name is required")
    .isLength({ min: 3, max: 100 })
    .withMessage("project_name must be between 3 and 100 characters"),
  body("project_description")
    .notEmpty()
    .withMessage("project_description is required")
    .isLength({ min: 3, max: 1000 })
    .withMessage("project_name must be between 3 and 100 characters"),
  body("project_amount")
    .notEmpty()
    .withMessage("project_amount is required")
    .isNumeric()
    .withMessage("project_amount must be a valid number"),

  body("project_deadline")
    .notEmpty()
    .withMessage("project_deadline is required")
    .isISO8601()
    .toDate()
    .custom((value) => {
      if (new Date(value) < Date.now()) {
        throw new Error("Project deadline must be a future date.");
      }
      return true;
    }),

  body("contract_receiver")
    .notEmpty()
    .withMessage("contract_receiver is required")
    .isMongoId()
    .withMessage("contract_receiver must be a valid MongoDB ObjectId"),

  body("milestones")
    .isArray()
    .withMessage("milestones must be an array")
    .isArray({ min: 1, max: 10 })
    .withMessage("milestones must be an array of milestone objects")
    .custom((milestones) => {
      if (milestones && milestones.length > 0) {
        milestones.forEach((milestone) => {
          if (
            !milestone.milestone_start_date ||
            !milestone.milestone_due_date
          ) {
            throw new Error("Each milestone must have start and due dates.");
          }
        });
      }
      return true;
    }),
];
const createProjectContractValidation = [
  body("trade_type")
    .notEmpty()
    .withMessage("trade_type is required")
    .isIn(["buying", "selling"])
    .withMessage("trade_type must be either 'buying' or 'selling'"),

  body("services")
    .notEmpty()
    .withMessage("services is required")
    .isLength({ min: 3, max: 100 })
    .withMessage("services must be between 3 and 100 characters"),

  body("project_name")
    .notEmpty()
    .withMessage("project_name is required")
    .isLength({ min: 3, max: 100 })
    .withMessage("project_name must be between 3 and 100 characters"),

  body("project_amount")
    .notEmpty()
    .withMessage("project_amount is required")
    .isNumeric()
    .withMessage("project_amount must be a valid number"),

  body("project_deadline")
    .notEmpty()
    .withMessage("project_deadline is required")
    .isISO8601()
    .toDate()
    .custom((value) => {
      if (new Date(value) < Date.now()) {
        throw new Error("Project deadline must be a future date.");
      }
      return true;
    }),

  body("contract_receiver")
    .notEmpty()
    .withMessage("contract_receiver is required")
    .isMongoId()
    .withMessage("contract_receiver must be a valid MongoDB ObjectId"),

  body("contract_sender")
    .notEmpty()
    .withMessage("contract_sender is required")
    .isMongoId()
    .withMessage("contract_sender must be a valid MongoDB ObjectId"),

  body("milestones")
    .isArray()
    .withMessage("milestones must be an array")
    .isArray({ min: 1, max: 10 })
    .withMessage("milestones must be an array of milestone objects")
    .custom((milestones) => {
      if (milestones && milestones.length > 0) {
        milestones.forEach((milestone) => {
          if (
            !milestone.milestone_start_date ||
            !milestone.milestone_due_date
          ) {
            throw new Error("Each milestone must have start and due dates.");
          }
        });
      }
      return true;
    }),
];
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
  // body("amount").notEmpty().withMessage("amount is required"),
  body("metadata").notEmpty().withMessage("meta-data should required"),
];
const upiPaymentRequestIntentOfSubspaceValidation = [
  body("phone").notEmpty().withMessage("phone number is required"),
  body("email").notEmpty().withMessage("email is required"),
  body("pan").notEmpty().withMessage("pan number is required"),
  body("purpose").notEmpty().withMessage("purpose is required"),
  // body("amount").notEmpty().withMessage("amount is required"),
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
//CRUD API's
router.post(
  "/create-contract",
  verifyAccessToken,
  customRole("admin"),
  createContract
);
router.get(
  "/get-all-contracts",
  verifyAccessToken,
  customRole("admin", "personal"),
  getAllContract
);
router.patch(
  "/update-contract",
  verifyAccessToken,
  customRole("admin"),
  updateContract
);
router.delete(
  "/delete-contract",
  verifyAccessToken,
  customRole("admin"),
  deleteContract
);

// CONTRACT's API's

router.post(
  "/generate-contract-with-ai",
  verifyAccessToken,
  customRole("admin", "personal"),
  generateContractWithOpenSeaAi
);

router.post(
  "/create-contract-with-milestone",
  createContractWithMilestoneValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  createContractWitMilestones
);
router.post(
  "/create-project-contract/:id",
  createProjectContractValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  projectContractCreate
);
router.get(
  "/get-all-contract-user/:id",
  verifyAccessToken,
  customRole("admin", "personal"),
  getAllProjectContractWithRespectToUser
);
router.get(
  "/get-all-contract-user-receiver/:id",
  verifyAccessToken,
  customRole("admin", "personal"),
  getAllProjectContractWithRespectToReceiver
);
// router.get('/get-all-contract-user-friend/:id',verifyAccessToken,customRole('admin','personal'),getAllProjectContractWithRespectToUserFriend)
router.get(
  "/get-contract-details/:id",
  verifyAccessToken,
  customRole("admin", "personal"),
  getProjectContractFromParams
);
router.patch(
  "/update-contract-user/:id",
  updateProjectContractValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  updateProjectContractWithRespectToUser
);
router.patch(
  "/action-update-contract/:id",
  updateAcceptanceStatusValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  updateContractAcceptanceStatus
);
// router.patch(
//   "/payment-made-to-trustopay-of-contract/:contract_id",
//   updatePaymentMadeToTrustopayValidation,
//   verifyAccessToken,
//   customRole("admin", "personal")
// );
// router.patch(
//   "/seller-started-working/:contract_id",
//   updateSellerStartedWorkingValidation,
//   verifyAccessToken,
//   customRole("admin", "personal")
// );
router.patch(
  "/seller-delivered-project/:contract_id",
  updatedSellerDeliveredProjectValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  updateSellerDeliveredProject
);
router.patch(
  "/buyer-confirm-delivery/:contract_id",
  updateBuyerConfirmDeliveryValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  updateBuyerConfirmDeliveredProject
);
router.patch(
  "/payout-request-from-user/:contract_id",
  updatePayoutRequestValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  updatePayoutRequestFromUser
);
// router.patch(
//   "/payment-released-from-seller/:contract_id",
//   updatePaymentReleasedfromSellerValidation,
//   verifyAccessToken,
//   customRole("admin", "personal")
// );
router.patch(
  "/update-status-of-payout/:contract_id",
  updateBuyerConfirmDeliveryValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  updateStatusOfPayout
);

//USER's API's
// router.get(
//   "/fetch-all-users",
//   verifyAccessToken,
//   customRole("admin", "personal"),
//   fetchAllUsers
// );

//API's to fetch the single user data
router.get(
  "/fetch-one-user/:phone",
  fetchOneUserValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  fetchOneUser
);
router.get(
  "/get-user-data/:id",
  verifyAccessToken,
  customRole("admin", "personal"),
  fetchUserData
);
//API's to fetch the bank account
router.get(
  "/fetch-bank-account/:user_id",
  fetchBankAccountValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  fetchBankAccount
);
//API's to add the Bank Account
router.patch(
  "/add-bank-account/:user_id",
  addBankAccountValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  addBankAccount
);
router.patch(
  "/add-fcm-token/:user_id",
  addFcmTokenValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  addFcmToken
);

//****Payment Related API's linked to subspace *****
router.post(
  "/upi-payment-request/:contract_id",
  upiPaymentRequestOfSubspaceValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  sendUPIPaymentRequestOfSubspace
);
router.post(
  "/upi-payment-request-intent/:contract_id",
  upiPaymentRequestIntentOfSubspaceValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  sendUPIPaymentRequestIntentOfSubspace
);
router.patch(
  "/check-payment-status/:contract_id",
  verifyPaymentStatusValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  checkUPIPaymentStatus
);
// router.post(
//   "/bank-payout-request/:contract_id",
//   bankPayoutRequestOfSubspaceValidation,
//   verifyAccessToken,
//   customRole("admin", "personal"),
//   sendBankPayoutRequest
// );
// router.post('/web-callback-hook',webCallBackHook)

//API's for KYC of Aadhar and Pan-card
router.get(
  "/send-aadhar-otp/:user_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  sendOtpAadharKyc
);
router.get(
  "/verify-aadhar-otp/:user_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  verifyOtpAadharKyc
);
router.get(
  "/fetch-pan-card-details/:user_id",
  verifyAccessToken,
  customRole("admin", "personal"),
  fetchPanDetailsKyc
);

//API's to check the transaction-record of user
router.get(
  "/get-transaction-history-data/:user_id",
  fetchTransactionRecordHistoryValidation,
  verifyAccessToken,
  customRole("admin", "personal"),
  fetchUserTransactionRecordHistory
);

//Admin CRUD's API's and Admin Payment related API

router.get(
  "/contract-fetch-from-admin-level",
  verifyAccessToken,
  customRole("admin"),
  fetchContractsFromAdmin
);
router.post(
  "/contract-create-from-admin-level",
  verifyAccessToken,
  customRole("admin"),
  createContractFromAdmin
);
router.patch(
  "/contract-update-from-admin-level",
  verifyAccessToken,
  customRole("admin"),
  updateContractFromAdmin
);
router.delete(
  "/contract-delete-from-admin-level",
  verifyAccessToken,
  customRole("admin"),
  deleteContractFromAdmin
);

router.get(
  "/get-contracts-between-users/:id",
  verifyAccessToken,
  customRole("admin", "personal"),
  getContractBwtweebUsers
);

router.get("/get-profile-data", verifyAccessToken, fetchUserProfile);

//Firebase-notification system API's
// router.post('/send-notification',
//   sendNotificationFromFirebase
// )
module.exports = router;
