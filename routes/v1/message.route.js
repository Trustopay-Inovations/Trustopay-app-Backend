const express = require("express");
const {
  allMessages,
  sendMessage,
} = require("../../controller/chat-app/message.controller");
const { protect } = require("../../middleware/authMiddleware");
const { verifyAccessToken } = require("../../middleware/config");
const { customRole } = require("../../middleware/users");


const router = express.Router();

router.get("/:chatId",customRole("admin","personal"),verifyAccessToken, allMessages);
router.post("/",customRole("admin","personal"),verifyAccessToken, sendMessage);

module.exports = router;
