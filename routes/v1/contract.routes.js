
const express = require("express");
const { verifyAccessToken } = require("../../middleware/config");
const { getAllContract } = require("../../controller/contract_controller");
const router = express.Router();



router.get(
  "/get-contracts-between-users/:id",
  verifyAccessToken,
  customRole("admin", "personal"),
  getAllContract
);


module.exports = router