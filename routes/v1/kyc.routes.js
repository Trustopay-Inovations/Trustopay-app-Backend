const express = require("express");
const router = express.Router();

const { verifyAccessToken } = require("../../middleware/config");
const { customRole } = require("../../middleware/authorization.middleware");
const {
  sendOtpAadharKyc,
  verifyOtpAadharKyc,
  fetchPanDetailsKyc,
} = require("../../controller/user_controller");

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

module.exports = router;
