const express = require("express");
const router = express.Router();

const chatControllers = require("../../controller/chat-app/chat.controller.js");
// const verifyJWT = require("../../../middlewares/auth.middlewares.js").verifyJWT;
const chatValidators = require("../../validators/chat.validators.js");
const mongoIdValidator = require("../../validators/common/mongodb.validators.js");
const validate = require("../../../validators/validate.js").validate;

// Middleware for JWT verification
// router.use(verifyJWT);

// Route for getting all chats
router.route("/").get(chatControllers.getAllChats);

// Route for searching available users
router.route("/users").get(chatControllers.searchAvailableUsers);

// Route for creating or getting a one-on-one chat
router.route("/c/:receiverId").post(
  mongoIdValidator.mongoIdPathVariableValidator("receiverId"),
  validate,
  chatControllers.createOrGetAOneOnOneChat
);

// Route for creating a group chat
router.route("/group").post(
  chatValidators.createAGroupChatValidator(),
  validate,
  chatControllers.createAGroupChat
);

// Routes for group chat details and modifications
router.route("/group/:chatId")
  .get(
    mongoIdValidator.mongoIdPathVariableValidator("chatId"),
    validate,
    chatControllers.getGroupChatDetails
  )
  .patch(
    mongoIdValidator.mongoIdPathVariableValidator("chatId"),
    chatValidators.updateGroupChatNameValidator(),
    validate,
    chatControllers.renameGroupChat
  )
  .delete(
    mongoIdValidator.mongoIdPathVariableValidator("chatId"),
    validate,
    chatControllers.deleteGroupChat
  );

// Routes for managing participants in group chats
router.route("/group/:chatId/:participantId")
  .post(
    mongoIdValidator.mongoIdPathVariableValidator("chatId"),
    mongoIdValidator.mongoIdPathVariableValidator("participantId"),
    validate,
    chatControllers.addNewParticipantInGroupChat
  )
  .delete(
    mongoIdValidator.mongoIdPathVariableValidator("chatId"),
    mongoIdValidator.mongoIdPathVariableValidator("participantId"),
    validate,
    chatControllers.removeParticipantFromGroupChat
  );

// Route for leaving a group chat
router.route("/leave/group/:chatId").delete(
  mongoIdValidator.mongoIdPathVariableValidator("chatId"),
  validate,
  chatControllers.leaveGroupChat
);

// Route for deleting a one-on-one chat
router.route("/remove/:chatId").delete(
  mongoIdValidator.mongoIdPathVariableValidator("chatId"),
  validate,
  chatControllers.deleteOneOnOneChat
);

// Export the router
module.exports = router;
