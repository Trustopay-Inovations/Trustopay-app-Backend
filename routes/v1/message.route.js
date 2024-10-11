const express = require("express");
const {
  allMessages,
  sendMessage,
} = require("../../controller/chat-app/message.controller");

const router = express.Router();

router.get("/:chatId", allMessages);
router.post("/", sendMessage);

module.exports = router;
