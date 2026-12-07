const mongoose = require('mongoose');

const VALID_STATUSES = ['P', 'A', 'H', 'S', 'CL', 'HD', 'WFH', ''];

const attendanceSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    year: {
      type: Number,
      required: true,
      min: 2000,
      max: 2100,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    // Map of day number ("1".."31") -> status ('P' | 'A' | 'H' | 'S' | 'CL' | 'HD')
    records: {
      type: Map,
      of: {
        type: String,
        enum: VALID_STATUSES,
      },
      default: () => new Map(),
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid'],
      default: 'Pending',
    },
    advance: {
      type: Number,
      default: 0,
      min: 0,
    },
    clOverride: {
      type: Number,
      default: null,
      min: 0,
    },
  },
  { timestamps: true }
);

attendanceSchema.index({ employee: 1, year: 1, month: 1 }, { unique: true });

module.exports = {
  Attendance: mongoose.model('Attendance', attendanceSchema),
  VALID_STATUSES,
};
