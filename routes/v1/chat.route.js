const express = require("express");
const {
  accessChat,
  fetchChats,
  createGroupChat,
  removeFromGroup,
  addToGroup,
  renameGroup,
} = require("../../controller/chat-app/chat.controller");
const { protect } = require("../../middleware/authMiddleware");

const router = express.Router();

router.post("/", accessChat);
router.get("/",protect, fetchChats);
router.post("/group", createGroupChat);
router.put("/rename", renameGroup);
router.put("/groupremove", removeFromGroup);
router.put("/groupadd", addToGroup);

module.exports = router;
