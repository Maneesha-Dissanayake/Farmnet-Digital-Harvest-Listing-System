const mongoose = require('mongoose');

const adViewSchema = new mongoose.Schema(
  {
    ad_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Advertiesetment',
      required: true,
      index: true,
    },
    seller_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    buyer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    viewDate: {
      type: String,
      required: true,
    },
    // Tracks blocked seller/buyer ObjectIds for dual-block-safe soft hiding
    hiddenByUsers: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
  },
  { timestamps: true }
);

// Prevent duplicate views from the same buyer on the same day
adViewSchema.index({ ad_id: 1, buyer_id: 1, viewDate: 1 }, { unique: true });

module.exports = mongoose.model('AdView', adViewSchema);