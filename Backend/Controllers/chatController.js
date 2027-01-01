const mongoose = require("mongoose");
const Advertisement = require("../Model/Advertiesetment");

const Message = require("../Model/Message");
const Conversation = require("../Model/Conversation");
const User = require("../Model/userModel");
const { deleteFromCloudinary } = require("../utils/cloudinary");

const createParticipantKey = (user1, user2) => {
  return [String(user1), String(user2)].sort().join("_");
};

const getCurrentUserId = (req) => String(req.user._id);

// Validate product ID
const isValidProductId = (productId) => {
  return !productId || mongoose.Types.ObjectId.isValid(productId);
};

// Find conversation using participants and product
const findConversation = (user1, user2, productId) => {
  const participantKey = createParticipantKey(user1, user2);

  const query = {
    participantKey,
    participants: {
      $all: [String(user1), String(user2)],
      $size: 2,
    },
  };

  if (productId) {
    query.productId = new mongoose.Types.ObjectId(productId);
  } else {
    query.$or = [
      { productId: null },
      { productId: { $exists: false } },
    ];
  }

  return Conversation.findOne(query);
};

// Send message
const sendMessage = async (req, res) => {
  try {
    const senderId = getCurrentUserId(req);
    const { receiverId, message, productId } = req.body;

    if (!receiverId) {
      return res.status(400).json({
        success: false,
        message: "Receiver ID is required",
      });
    }

    const file = req.file;
    const cleanMessage = typeof message === "string" ? message.trim() : "";

    if (!cleanMessage && !file) {
      return res.status(400).json({
        success: false,
        message: "Message or file is required",
      });
    }

    if (cleanMessage.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 1000 characters",
      });
    }

    const messageType = !file
      ? "text"
      : file.mimetype.startsWith("image/")
      ? "image"
      : "document";

    const fileUrl = file ? file.path : "";
    const fileName = file ? file.originalname : "";

    if (!mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid receiver ID",
      });
    }

    const receiver = await User.findById(receiverId);

    if (!receiver) {
      return res.status(404).json({
        success: false,
        message: "Receiver not found",
      });
    }

    if (!["buyer", "seller"].includes(receiver.role)) {
      return res.status(403).json({
        success: false,
        message: "Invalid receiver role",
      });
    }

    if (receiver.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Receiver account is inactive",
      });
    }

    const sender = await User.findById(senderId);

    if (!sender) {
      return res.status(404).json({
        success: false,
        message: "Sender not found",
      });
    }

    if (!["buyer", "seller"].includes(sender.role)) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to send messages",
      });
    }

    if (sender.role === receiver.role) {
      return res.status(403).json({
        success: false,
        message: "Chat is only allowed between buyers and sellers",
      });
    }

    if (sender.isActive === false) {
      return res.status(403).json({
        success: false,
        code: "ACCOUNT_BLOCKED",
        message: "Sender account is inactive",
      });
    }

    if (senderId === String(receiverId)) {
      return res.status(400).json({
        success: false,
        message: "You cannot send a message to yourself",
      });
    }

    if (!isValidProductId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    if (productId) {
      const product = await Advertisement.findById(productId);

      if (!product || product.hiddenByBlock === true) {
        return res.status(404).json({
          success: false,
          message: "Advertisement not found",
        });
      }

      const sellerParticipantId =
        sender.role === "seller" ? senderId : receiverId;

      if (String(product.seller_id) !== String(sellerParticipantId)) {
        return res.status(403).json({
          success: false,
          message: "This product does not belong to the seller",
        });
      }
    }

    let conversation = await findConversation(senderId, receiverId, productId);

    if (
      conversation &&
      (!conversation.participants.some((id) => String(id) === senderId) ||
        !conversation.participants.some(
          (id) => String(id) === String(receiverId)
        ))
    ) {
      return res.status(403).json({
        success: false,
        message: "Invalid conversation participants",
      });
    }

    if (conversation && conversation.blockedParticipants?.length > 0) {
      return res.status(403).json({
        success: false,
        message: "Cannot send messages in an unavailable conversation",
      });
    }

    // If it doesn't exist, create a new conversation
    if (!conversation) {
      try {
        conversation = await Conversation.create({
          participants: [senderId, receiverId],
          participantKey: createParticipantKey(senderId, receiverId),
          lastMessageText: "",
          ...(productId ? { productId } : {}),
        });
      } catch (error) {
        if (error.code === 11000) {
          conversation = await findConversation(
            senderId,
            receiverId,
            productId
          );
        } else {
          throw error;
        }
      }
    }

    if (!conversation || conversation.blockedParticipants?.length > 0) {
      return res.status(403).json({
        success: false,
        message: "Cannot send messages in an unavailable conversation",
      });
    }

    const newMessage = new Message({
      conversationId: conversation._id,
      senderId,
      receiverId,
      message: cleanMessage,
      text: cleanMessage,
      messageType,
      fileUrl,
      fileName,
    });

    const savedMessage = await newMessage.save();
    conversation.lastMessageText =
      cleanMessage || (messageType === "image" ? "Photo" : fileName);

    await conversation.save();

    // Emit message after saving
    const io = req.app.get("io");

    if (io) {
      io.to(String(receiverId)).emit("receiveMessage", {
        ...savedMessage.toObject(),
        senderId: String(senderId),
        receiverId: String(receiverId),
      });

      console.log("MESSAGE SENT TO ROOM:", String(receiverId));
    }

    res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: savedMessage,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Get messages for a specific product conversation
const getMessages = async (req, res) => {
  try {
    const { user1, user2 } = req.params;
    const { productId } = req.query;
    const currentUserId = getCurrentUserId(req);

    if (String(user1) === String(user2)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation participants",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(user1) ||
      !mongoose.Types.ObjectId.isValid(user2)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    if (String(user1) !== currentUserId && String(user2) !== currentUserId) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to view this conversation",
      });
    }

    if (!isValidProductId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    if (productId) {
      const product = await Advertisement.findById(productId);

      if (!product || product.hiddenByBlock === true) {
        return res.status(404).json({
          success: false,
          message: "Advertisement not found",
        });
      }
    }

    const conversation = await findConversation(user1, user2, productId);

    // No conversation yet or hidden by block = no messages
    if (!conversation || conversation.blockedParticipants?.length > 0) {
      return res.status(200).json({
        success: true,
        data: [],
      });
    }

    // Load only visible messages belonging to this conversation
    const messages = await Message.find({
      conversationId: conversation._id,
      deletedFor: { $ne: currentUserId },
      "blockedParticipants.0": { $exists: false },
    }).sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      data: messages,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Mark messages as read
const markMessagesAsRead = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const currentUserId = getCurrentUserId(req);

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    if (!conversation.participants.some((id) => String(id) === currentUserId)) {
      return res.status(403).json({
        success: false,
        message: "Not allowed",
      });
    }

    if (conversation.blockedParticipants?.length > 0) {
      return res.status(200).json({
        success: true,
        message: "No unread messages",
        modifiedCount: 0,
      });
    }

    const otherUserId = conversation.participants.find(
      (id) => String(id) !== currentUserId
    );

    const allConversations = await Conversation.find({
      participants: {
        $all: [currentUserId, String(otherUserId)],
        $size: 2,
      },
      "blockedParticipants.0": { $exists: false },
    }).select("_id");

    const conversationIds = allConversations.map((conv) => conv._id);

    if (conversationIds.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No unread messages",
        modifiedCount: 0,
      });
    }

    const unreadMessages = await Message.find({
      conversationId: { $in: conversationIds },
      receiverId: currentUserId,
      isRead: { $ne: true },
      "blockedParticipants.0": { $exists: false },
    }).select("senderId conversationId");

    const result = await Message.updateMany(
      {
        conversationId: { $in: conversationIds },
        receiverId: currentUserId,
        isRead: { $ne: true },
        "blockedParticipants.0": { $exists: false },
      },
      {
        $set: { isRead: true },
      }
    );

    const io = req.app.get("io");

    if (io && result.modifiedCount > 0) {
      const senderIds = [
        ...new Set(unreadMessages.map((msg) => String(msg.senderId))),
      ];

      senderIds.forEach((senderId) => {
        io.to(senderId).emit("messagesSeen", {
          conversationId: String(conversationId),
          readerId: currentUserId,
        });
      });
    }

    console.log("MARK AS READ:", {
      currentUserId,
      conversationIds,
      modifiedCount: result.modifiedCount,
    });

    return res.status(200).json({
      success: true,
      message: "Messages marked as read",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Mark messages as read error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Delete Message - For Me / For Everyone
const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { deleteType } = req.body;
    const currentUserId = getCurrentUserId(req);

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    if (!["me", "everyone"].includes(deleteType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delete type",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findById(message.conversationId);

    if (
      !conversation ||
      !conversation.participants.some((id) => String(id) === currentUserId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Not allowed",
      });
    }

    if (
      conversation.blockedParticipants?.length > 0 ||
      message.blockedParticipants?.length > 0
    ) {
      return res.status(403).json({
        success: false,
        message: "Conversation is unavailable",
      });
    }

    const io = req.app.get("io");

    // Delete for Me
    if (deleteType === "me") {
      await Message.updateOne(
        { _id: messageId },
        { $addToSet: { deletedFor: currentUserId } }
      );

      return res.status(200).json({
        success: true,
        message: "Message deleted for you",
      });
    }

    // Only sender can delete for everyone
    if (String(message.senderId) !== currentUserId) {
      return res.status(403).json({
        success: false,
        message: "Only sender can delete for everyone",
      });
    }

    // Allow Delete for Everyone only within 6 hours
    const SIX_HOURS = 6 * 60 * 60 * 1000;
    const messageAge = Date.now() - new Date(message.createdAt).getTime();

    if (messageAge > SIX_HOURS) {
      return res.status(403).json({
        success: false,
        message: "You can only delete messages for everyone within 6 hours",
      });
    }

    // Delete attachment from Cloudinary
    if (message.fileUrl) {
      const resourceType = message.messageType === "image" ? "image" : "raw";
      await deleteFromCloudinary(message.fileUrl, resourceType);
    }

    await Message.findByIdAndDelete(messageId);

    if (io) {
      conversation.participants.forEach((participantId) => {
        io.to(String(participantId)).emit("messageDeleted", {
          messageId: String(messageId),
          conversationId: String(message.conversationId),
          deleteType: "everyone",
        });
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message deleted for everyone",
    });
  } catch (error) {
    console.error("Delete message error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete message",
    });
  }
};

const createOrGetConversation = async (req, res) => {
  try {
    const { buyerId, sellerId, productId } = req.body;
    console.log("CONVERSATION REQUEST:", req.body);

    if (!buyerId || !sellerId) {
      return res.status(400).json({
        success: false,
        message: "buyerId and sellerId are required",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(buyerId) ||
      !mongoose.Types.ObjectId.isValid(sellerId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid buyer or seller ID",
      });
    }

    if (String(buyerId) === String(sellerId)) {
      return res.status(400).json({
        success: false,
        message: "Buyer and seller cannot be the same user",
      });
    }

    const buyer = await User.findById(buyerId);

    if (!buyer) {
      return res.status(404).json({
        success: false,
        message: "Buyer not found",
      });
    }

    const seller = await User.findById(sellerId);

    if (!seller) {
      return res.status(404).json({
        success: false,
        message: "Seller not found",
      });
    }

    if (buyer.role !== "buyer") {
      return res.status(403).json({
        success: false,
        message: "User is not a buyer",
      });
    }

    if (seller.role !== "seller") {
      return res.status(403).json({
        success: false,
        message: "User is not a seller",
      });
    }

    if (buyer.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Buyer account is inactive",
      });
    }

    if (seller.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Seller account is inactive",
      });
    }

    const currentUserId = getCurrentUserId(req);

    if (String(buyerId) !== currentUserId && String(sellerId) !== currentUserId) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to create this conversation",
      });
    }

    // Check whether conversation already exists
    if (!isValidProductId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    if (productId) {
      const product = await Advertisement.findById(productId);

      if (!product || product.hiddenByBlock === true) {
        return res.status(404).json({
          success: false,
          message: "Advertisement not found",
        });
      }

      if (String(product.seller_id) !== String(sellerId)) {
        return res.status(403).json({
          success: false,
          message: "This product does not belong to the seller",
        });
      }
    }

    let conversation = await findConversation(buyerId, sellerId, productId);
    console.log("EXISTING CONVERSATION:", conversation);

    if (conversation && conversation.blockedParticipants?.length > 0) {
      return res.status(403).json({
        success: false,
        message: "Conversation is unavailable",
      });
    }

    // Create only if it doesn't exist
    if (!conversation) {
      try {
        conversation = await Conversation.create({
          participants: [buyerId, sellerId],
          participantKey: createParticipantKey(buyerId, sellerId),
          productId: productId || null,
          lastMessageText: "",
        });

        console.log("CREATED CONVERSATION:", conversation);
      } catch (error) {
        if (error.code === 11000) {
          conversation = await findConversation(buyerId, sellerId, productId);
        } else {
          throw error;
        }
      }
    }

    if (!conversation || conversation.blockedParticipants?.length > 0) {
      return res.status(403).json({
        success: false,
        message: "Conversation is unavailable",
      });
    }

    return res.status(200).json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    console.error("Conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const getUserConversations = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = getCurrentUserId(req);

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    if (String(userId) !== currentUserId) {
      return res.status(403).json({
        success: false,
        message: "You can only view your own conversations",
      });
    }

    // Get only visible conversations for this user
    const conversations = await Conversation.find({
      participants: userId,
      "blockedParticipants.0": { $exists: false },
    }).sort({ updatedAt: -1 });

    // Remove duplicate users from conversation list
    const uniqueConversations = [];
    const seenUsers = new Set();

    for (const conversation of conversations) {
      const otherUserId = conversation.participants.find(
        (id) => String(id) !== String(userId)
      );

      if (!otherUserId) continue;

      const otherUserKey = String(otherUserId);

      if (!seenUsers.has(otherUserKey)) {
        seenUsers.add(otherUserKey);
        uniqueConversations.push(conversation);
      }
    }

    // Get the other user's details (skip blocked/deleted users)
    const conversationList = await Promise.all(
      uniqueConversations.map(async (conversation) => {
        const otherUserId = conversation.participants.find(
          (id) => String(id) !== String(userId)
        );

        const otherUser = await User.findById(otherUserId).select(
          "username fullName profileImage role isActive"
        );

        if (!otherUser || otherUser.isActive === false) {
          return null;
        }

        const userConversationIds = conversations
          .filter(
            (conv) =>
              conv.participants.some((id) => String(id) === currentUserId) &&
              conv.participants.some(
                (id) => String(id) === String(otherUserId)
              )
          )
          .map((conv) => conv._id);

        const unreadCount = await Message.countDocuments({
          conversationId: { $in: userConversationIds },
          receiverId: currentUserId,
          isRead: { $ne: true },
          deletedFor: { $ne: currentUserId },
          "blockedParticipants.0": { $exists: false },
        });

        return {
          conversationId: conversation._id,
          userId: otherUserId,
          unreadCount,
          name:
            otherUser.role === "seller"
              ? otherUser.fullName || "Seller"
              : otherUser.username || "Buyer",
          image: otherUser.profileImage || "",
          role: otherUser.role || "",
          lastMessage: conversation.lastMessageText || "No messages yet",
          productId: conversation.productId,
          updatedAt: conversation.updatedAt,
        };
      })
    );

    return res.status(200).json({
      success: true,
      data: conversationList.filter(Boolean),
    });
  } catch (error) {
    console.error("Get conversations error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  sendMessage,
  getMessages,
  createOrGetConversation,
  getUserConversations,
  markMessagesAsRead,
  deleteMessage,
};