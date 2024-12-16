const express = require("express");
const router = express.Router();

const { createForm, getForm } = require("../../controller/forms_controller");
const { webCallBackHook } = require("../../controller/payment_controller");

router.post("/create-form", createForm);
router.get("/fetch-form/:service_name", getForm);
router.post("/web-callback-hook", webCallBackHook);

module.exports = router;
