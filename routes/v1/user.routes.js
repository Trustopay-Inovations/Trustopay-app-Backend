
const express = require("express");
const { verifyAccessToken } = require("../../middleware/config");
const { fetchUserProfile } = require("../../controller/user_controller");
const router = express.Router();



router.get(
  "/get-profile-data",
  verifyAccessToken,
  fetchUserProfile
);


module.exports = router