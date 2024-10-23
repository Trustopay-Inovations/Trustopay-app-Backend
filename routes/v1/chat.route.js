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
const { verifyAccessToken } = require("../../middleware/config");
const { customRole } = require("../../middleware/users");


const router = express.Router();

router.post("/",customRole("admin","personal"),verifyAccessToken, accessChat);
router.get("/",customRole("admin","personal"),verifyAccessToken, fetchChats);
router.post("/group", createGroupChat);
router.put("/rename", renameGroup);
router.put("/groupremove", removeFromGroup);
router.put("/groupadd", addToGroup);

module.exports = router;
