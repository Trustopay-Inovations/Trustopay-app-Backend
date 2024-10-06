const express = require("express");
const router = express.Router();

const messageControllers = require("../../controller/chat-app/message.controller.js");
const verifyJWT = require("../../../middlewares/auth.middlewares.js").verifyJWT;
const { verifyAccessToken } = require("../../middleware/config");
// const upload = require("../../../middlewares/multer.middlewares.js").upload;
const messageValidators = require("../../validator/message.validators.js");
const {mongoIdValidator} = require("../../validators/common/mongodb.validators.js");
// const validate = require("../../validators/validate.js");

// Middleware for JWT verification
// router.use(verifyJWT);

// Routes for messages in a specific chat
router.route("/:chatId")
  .get(
    mongoIdValidator.mongoIdPathVariableValidator("chatId"),
    validate,
    messageControllers.getAllMessages
  )
  .post(
    upload.fields([{ name: "attachments", maxCount: 5 }]),
    mongoIdValidator.mongoIdPathVariableValidator("chatId"),
    messageValidators.sendMessageValidator(),
    validate,
    messageControllers.sendMessage
  );

// Route for deleting a message based on chatId and messageId
router.route("/:chatId/:messageId")
  .delete(
    mongoIdValidator.mongoIdPathVariableValidator("chatId"),
    mongoIdValidator.mongoIdPathVariableValidator("messageId"),
    validate,
    messageControllers.deleteMessage
  );

// Export the router
module.exports = router;
