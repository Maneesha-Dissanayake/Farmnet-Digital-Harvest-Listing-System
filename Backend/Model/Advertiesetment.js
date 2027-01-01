const mongoose = require('mongoose');

const advertisementSchema = new mongoose.Schema(
  {
    // Define structure of the advertisement document in MongoDB
    seller_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    variety: {
      type: String,
      trim: true,
      default: '',
    },
    quantity: {
      type: Number,
      required: true,
    },
    unit: {
      type: String,
      default: 'kg',
    },
    pricePerUnit: {
      type: Number,
      required: true,
    },
    harvestDate: {
      type: Date,
      required: true,
    },
    district: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    isOrganic: {
      type: Boolean,
      default: false,
    },
    acceptsBids: {
      type: Boolean,
      default: false,
    },
    organicLevel: {
      type: String,
      required: true,
    },
    packaging: {
      type: String,
      required: true,
    },
    images: [
      {
        type: String,
        required: true,
      },
    ],
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'hidden'],
      default: 'pending', // New listings are queued for admin approval
    },
    moderationReason: {
      type: String,
      trim: true,
      default: '', // Optional reason set when an admin hides or rejects a listing
    },
    hiddenByBlock: {
      type: Boolean,
      default: false, // True only when hidden due to seller account block
    },
    previousStatus: {
      type: String,
      default: null, // Stores original status (incl. legacy values) for safe restore
    },
    previousModerationReason: {
      type: String,
      default: '', // Stores original moderation reason before block cascade
    },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.Advertisement ||
  mongoose.model('Advertisement', advertisementSchema);