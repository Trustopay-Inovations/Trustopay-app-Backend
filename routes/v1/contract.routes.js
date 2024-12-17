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
const { customRole } = require("../../middleware/authorization.middleware");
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

router.use(verifyAccessToken);
router.get("/get-contracts-between-users/:id", getContractBwtweebUsers);

router.use(customRole("admin"));
router.get("/get-all-contracts", getAllContract);
router.post("/create-contract", createContract);
router.patch("/update-contract", updateContract);
router.delete("/delete-contract", deleteContract);

// CONTRACT's API's
customRole("admin", "personal");
router.post(
  "/create-project-contract/:id",
  createProjectContractValidation,
  projectContractCreate
);

router.get(
  "/get-all-contract-user/:id",
  getAllProjectContractWithRespectToUser
);

router.get(
  "/get-all-contract-user-receiver/:id",
  getAllProjectContractWithRespectToReceiver
);

router.get("/get-contract-details/:id", getProjectContractFromParams);

router.patch(
  "/update-contract-user/:id",
  updateProjectContractValidation,
  updateProjectContractWithRespectToUser
);

router.patch(
  "/action-update-contract/:id",
  updateAcceptanceStatusValidation,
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
  updateSellerDeliveredProject
);
router.patch(
  "/buyer-confirm-delivery/:contract_id",
  updateBuyerConfirmDeliveryValidation,
  updateBuyerConfirmDeliveredProject
);
router.patch(
  "/payout-request-from-user/:contract_id",
  updatePayoutRequestValidation,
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
  updateStatusOfPayout
);

module.exports = router;
