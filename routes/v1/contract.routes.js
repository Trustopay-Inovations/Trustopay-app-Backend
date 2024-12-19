
const express = require("express");
const { verifyAccessToken } = require("../../middleware/config");
const { getAllContract, getContractBwtweebUsers } = require("../../controller/contract_controller");
const router = express.Router();



router.get(
  "/get-contracts-between-users/:id",
  verifyAccessToken,
  customRole("admin", "personal"),
  getContractBwtweebUsers
);


module.exports = router