const express = require("express");
const router = express.Router();

const {createOrGetAOneOnOneChat,deleteOneOnOneChat,getAllChats,searchAvailableUsers,} = require("../../controller/chat-app/chat.controller.js");
// const verifyJWT = require("../../../middlewares/auth.middlewares.js").verifyJWT;
const {createAGroupChatValidator, updateGroupChatNameValidator} = require("../../validator/chat.validators.js");
const {mongoIdPathVariableValidator,mongoIdRequestBodyValidator} = require("../../validator/common/mongodb.validators.js");
const {validate} = require("../../validator/validate.js")

// Middleware for JWT verification
// router.use(verifyJWT);

// Route for getting all chats
router.get("/",getAllChats);

// Route for searching available users
router.get("/users",searchAvailableUsers);

// Route for creating or getting a one-on-one chat
router.post("/c/:receiverId",
  mongoIdPathVariableValidator("receiverId"),
  validate,
  createOrGetAOneOnOneChat
);

// Route for deleting a one-on-one chat
router.delete(
  "/remove/:chatId",
  mongoIdPathVariableValidator("chatId"),
  validate,
  deleteOneOnOneChat
);

// // Route for creating a group chat
// router.post(
//   "/group",
//   createAGroupChatValidator(),
//   validate,
//   createAGroupChat
// );

// // Routes for group chat details and modifications
// router.get(
//     "/group/:chatId",
//     mongoIdPathVariableValidator("chatId"),
//     validate,
//     getGroupChatDetails
//   )
//   .patch(
//     mongoIdPathVariableValidator("chatId"),
//     updateGroupChatNameValidator(),
//     validate,
//     renameGroupChat
//   )
//   .delete(
//     mongoIdPathVariableValidator("chatId"),
//     validate,
//     deleteGroupChat
//   );

// // Routes for managing participants in group chats
// router.route("/group/:chatId/:participantId")
//   .post(
//     mongoIdPathVariableValidator("chatId"),
//     mongoIdPathVariableValidator("participantId"),
//     validate,
//     addNewParticipantInGroupChat
//   )
//   .delete(
//     mongoIdPathVariableValidator("chatId"),
//     mongoIdPathVariableValidator("participantId"),
//     validate,
//     removeParticipantFromGroupChat
//   );

// // Route for leaving a group chat
// router.delete(
//   "/leave/group/:chatId",
//   mongoIdPathVariableValidator("chatId"),
//   validate,
//   leaveGroupChat
// );

// Export the router
module.exports = router;
