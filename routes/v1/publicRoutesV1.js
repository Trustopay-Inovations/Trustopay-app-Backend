const express = require("express");
const router = express.Router();

const { body } = require("express-validator");
const { user_signup } = require("../../controller/user_controller");

router.post("/signup", user_signup);

module.exports = router;
