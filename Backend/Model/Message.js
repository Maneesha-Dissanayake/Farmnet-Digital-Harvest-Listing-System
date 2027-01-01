const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },
    senderId: {
      type: String,
      required: true,
      validate: {
        validator: (id) => mongoose.Types.ObjectId.isValid(id),
        message: "Invalid sender ID",
      },
    },
    receiverId: {
      type: String,
      required: true,
      validate: {
        validator: (id) => mongoose.Types.ObjectId.isValid(id),
        message: "Invalid receiver ID",
      },
    },

    isRead: {
      type: Boolean,
      default: false,
    },

    messageType: {
      type: String,
      enum: ["text", "image", "document"],
      default: "text",
    },

    fileUrl: {
      type: String,
      default: "",
    },

    fileName: {
      type: String,
      default: "",
    },

    deletedFor: {
      type: [String],
      default: [],
    },

    // Tracks blocked participant IDs (String) for dual-block-safe soft hiding
    blockedParticipants: {
      type: [String],
      default: [],
    },

    message: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },
    text: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Fallback to ensure either text or message is populated
messageSchema.pre("save", function () {
  if (!this.message && this.text) {
    this.message = this.text;
  } else if (!this.text && this.message) {
    this.text = this.message;
  }
  if (this.senderId === this.receiverId) {
    throw new Error("Sender and receiver cannot be the same");
  }
});

module.exports = mongoose.model("Message", messageSchema);