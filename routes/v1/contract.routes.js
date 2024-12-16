const express = require("express");
const { verifyAccessToken } = require("../../middleware/config");
const router = express.Router();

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
  getContractBwtweebUsers,
} = require("../../controller/contract_controller");
const { customRole } = require("../../middleware/users");
const {
  createProjectContractValidation,
  updateProjectContractValidation,
  updateAcceptanceStatusValidation,
  updatedSellerDeliveredProjectValidation,
  updateBuyerConfirmDeliveryValidation,
  updatePayoutRequestValidation,
} = require("../../validator/ReqBodyValidations");
const {
  updatePayoutRequestFromUser,
  updateStatusOfPayout,
} = require("../../controller/payment_controller");

router.post(
  "/create-contract",
  verifyAccessToken,
  customRole("admin"),
  createContract
);
router.get(
  "/get-contracts-between-users/:id",
  verifyAccessToken,
  customRole("admin", "personal"),
  getContractBwtweebUsers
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

module.exports = router;
