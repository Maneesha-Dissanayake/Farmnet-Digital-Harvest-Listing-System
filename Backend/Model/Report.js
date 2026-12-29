const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reportedUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
      default: null,
    },
    reportedUserRole: {
      type: String,
      enum: ['buyer', 'seller'],
      required: false,
    },
    reportedItem: {
      type: mongoose.Schema.Types.ObjectId,
      required: false,
      default: null,
    },
    itemType: {
      type: String,
      enum: ['User', 'Advertisement', 'Chat'],
      required: true,
    },
    reporterRole: {
      type: String,
      enum: ['buyer', 'seller'],
    },
    reason: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    evidenceImage: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['Pending', 'Reviewed', 'Resolved'],
      default: 'Pending',
    },
    adminAction: {
      type: String,
      default: 'None',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Report || mongoose.model('Report', reportSchema);