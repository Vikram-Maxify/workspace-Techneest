const mongoose = require('mongoose');

const workLogSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    // YYYY-MM-DD local date string for clean day-wise grouping
    date: {
      type: String,
      required: true,
      index: true,
    },
    startTime: {
      type: Date,
      required: true,
    },
    startNote: {
      type: String,
      required: [true, 'Please describe what work you are starting'],
      trim: true,
    },
    endTime: {
      type: Date,
      default: null,
    },
    endNote: {
      type: String,
      trim: true,
      default: '',
    },
    durationMinutes: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Working', 'Completed'],
      default: 'Working',
    },
  },
  { timestamps: true }
);

workLogSchema.index({ employee: 1, date: -1, startTime: -1 });

module.exports = mongoose.model('WorkLog', workLogSchema);
