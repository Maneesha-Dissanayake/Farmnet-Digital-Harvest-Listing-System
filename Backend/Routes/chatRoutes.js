const { protect,authorizeRoles } = require("../Middleware/authMiddleware");

const express = require("express");

const upload = require("../Middleware/chatUploadMiddleware");

const {
  sendMessage,
  getMessages,
  createOrGetConversation,
  getUserConversations,
  markMessagesAsRead,
  deleteMessage,
} = require("../Controllers/chatController");

const router = express.Router();

router.use(protect , authorizeRoles("buyer", "seller", ));

router.post("/conversation", createOrGetConversation);

router.get("/conversations/:userId", getUserConversations);

router.post("/send", upload.single("file"), sendMessage);

router.patch("/read/:conversationId", markMessagesAsRead);

router.delete("/message/:messageId", deleteMessage);

router.get("/:user1/:user2", getMessages);

module.exports = router;