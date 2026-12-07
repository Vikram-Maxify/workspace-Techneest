const express = require('express');
const router = express.Router();
const WorkLog = require('../models/WorkLog');

// GET /api/worklogs?employeeId=&date=&year=&month=&status=
router.get('/', async (req, res) => {
  try {
    const { employeeId, date, year, month, status } = req.query;
    const filter = {};

    if (employeeId) filter.employee = employeeId;
    if (status && ['Working', 'Completed'].includes(status)) filter.status = status;

    if (date) {
      filter.date = date;
    } else if (year && month) {
      const prefix = `${year}-${String(month).padStart(2, '0')}`;
      filter.date = { $regex: `^${prefix}` };
    }

    const logs = await WorkLog.find(filter)
      .populate('employee', 'name empId designation phone')
      .sort({ date: -1, startTime: -1 })
      .limit(250);

    const activeCount = logs.filter((l) => l.status === 'Working').length;
    const completedCount = logs.filter((l) => l.status === 'Completed').length;

    res.json({
      activeCount,
      completedCount,
      total: logs.length,
      logs,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch work logs', error: err.message });
  }
});

module.exports = router;
