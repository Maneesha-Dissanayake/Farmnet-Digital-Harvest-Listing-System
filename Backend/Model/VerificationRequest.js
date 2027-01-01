const mongoose = require('mongoose');

const verificationRequestSchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'revoked'],
      default: 'pending',
    },
    adminNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Fast lookups for latest request per seller and status-filtered lists
verificationRequestSchema.index({ sellerId: 1, createdAt: -1 });
verificationRequestSchema.index({ status: 1, createdAt: -1 });

// Allow at most one 'pending' request per seller (keeps unlimited past history)
verificationRequestSchema.index(
  { sellerId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
  }
);

module.exports = mongoose.model('VerificationRequest', verificationRequestSchema);