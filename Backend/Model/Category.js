const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true, // e.g., 'Vegetables', 'Fruits'
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    varieties: {
      type: [String],
      default: [], // e.g., ['Jaffna Special', 'Bombay Onion']
    },
    isActive: {
      type: Boolean,
      default: true,
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);