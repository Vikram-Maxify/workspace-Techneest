const express = require('express');
const router = express.Router();
const Employee = require('../models/Employee');
const { Attendance, VALID_STATUSES } = require('../models/Attendance');
const { getDaysInMonth, getSundaysInMonth } = require('../utils/salaryCalculator');

// Helper: convert Mongoose Map to plain object
function mapToObject(map) {
  const obj = {};
  if (!map) return obj;
  for (const [k, v] of map.entries()) {
    obj[k] = v;
  }
  return obj;
}

// Helper: max day allowed up to today's date (no future attendance filling)
function getMaxAllowedDay(year, month) {
  const now = new Date();
  const todayY = now.getFullYear();
  const todayM = now.getMonth() + 1;
  const todayD = now.getDate();
  const daysInMonth = getDaysInMonth(year, month);

  if (year > todayY || (year === todayY && month > todayM)) {
    return 0;
  }
  if (year === todayY && month === todayM) {
    return Math.min(todayD, daysInMonth);
  }
  return daysInMonth;
}

// GET /api/attendance?year=2026&month=12
router.get('/', async (req, res) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const month = Number(req.query.month) || new Date().getMonth() + 1;
    const daysInMonth = getDaysInMonth(year, month);
    const maxAllowedDay = getMaxAllowedDay(year, month);
    const sundays = getSundaysInMonth(year, month);

    const employees = await Employee.find().sort({ empId: 1 });
    const attendances = await Attendance.find({ year, month });

    const attByEmpId = new Map();
    for (const att of attendances) {
      attByEmpId.set(String(att.employee), mapToObject(att.records));
    }

    const rows = employees.map((emp) => ({
      employee: emp,
      records: attByEmpId.get(String(emp._id)) || {},
    }));

    res.json({
      year,
      month,
      daysInMonth,
      maxAllowedDay,
      sundays,
      rows,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch attendance', error: err.message });
  }
});

// PUT /api/attendance/:employeeId - save full month or partial updates for one employee
router.put('/:employeeId', async (req, res) => {
  try {
    const { year, month, records } = req.body;
    const { employeeId } = req.params;

    if (!year || !month || typeof records !== 'object') {
      return res.status(400).json({ message: 'year, month, and records object are required' });
    }

    const y = Number(year);
    const m = Number(month);
    const maxAllowedDay = getMaxAllowedDay(y, m);
    if (maxAllowedDay === 0) {
      return res.status(400).json({ message: 'Future month attendance cannot be filled' });
    }

    const cleaned = {};
    for (const [dayKey, status] of Object.entries(records)) {
      const dayNum = Number(dayKey);
      if (dayNum >= 1 && dayNum <= maxAllowedDay && VALID_STATUSES.includes(status)) {
        if (status) {
          cleaned[String(dayNum)] = status;
        }
      }
    }

    const doc = await Attendance.findOneAndUpdate(
      { employee: employeeId, year: y, month: m },
      { $set: { records: cleaned } },
      { new: true, upsert: true }
    );

    res.json({
      employee: employeeId,
      year: y,
      month: m,
      records: mapToObject(doc.records),
    });
  } catch (err) {
    res.status(400).json({ message: 'Failed to save attendance', error: err.message });
  }
});

// POST /api/attendance/bulk - save multiple employees' attendance in one call
router.post('/bulk', async (req, res) => {
  try {
    const { year, month, entries } = req.body;
    if (!year || !month || !Array.isArray(entries)) {
      return res.status(400).json({ message: 'year, month, and entries array are required' });
    }

    const y = Number(year);
    const m = Number(month);
    const maxAllowedDay = getMaxAllowedDay(y, m);
    if (maxAllowedDay === 0) {
      return res.status(400).json({ message: 'Future month attendance cannot be filled' });
    }

    const ops = entries.map(({ employeeId, records }) => {
      const cleaned = {};
      for (const [dayKey, status] of Object.entries(records || {})) {
        const dayNum = Number(dayKey);
        if (dayNum >= 1 && dayNum <= maxAllowedDay && VALID_STATUSES.includes(status) && status) {
          cleaned[String(dayNum)] = status;
        }
      }
      return {
        updateOne: {
          filter: { employee: employeeId, year: y, month: m },
          update: { $set: { records: cleaned } },
          upsert: true,
        },
      };
    });

    if (ops.length > 0) {
      await Attendance.bulkWrite(ops);
    }

    res.json({ message: 'Attendance saved successfully', count: ops.length });
  } catch (err) {
    res.status(400).json({ message: 'Failed to bulk save attendance', error: err.message });
  }
});

// POST /api/attendance/autofill-sundays - mark Sundays up to today as 'S'
router.post('/autofill-sundays', async (req, res) => {
  try {
    const { year, month } = req.body;
    if (!year || !month) {
      return res.status(400).json({ message: 'year and month are required' });
    }

    const y = Number(year);
    const m = Number(month);
    const maxAllowedDay = getMaxAllowedDay(y, m);
    if (maxAllowedDay === 0) {
      return res.status(400).json({ message: 'Cannot auto-fill Sundays for a future month' });
    }

    const sundays = getSundaysInMonth(y, m).filter((d) => d <= maxAllowedDay);
    const employees = await Employee.find();

    for (const emp of employees) {
      const doc =
        (await Attendance.findOne({ employee: emp._id, year: y, month: m })) ||
        new Attendance({ employee: emp._id, year: y, month: m, records: {} });

      for (const sunDay of sundays) {
        const key = String(sunDay);
        if (!doc.records.get(key)) {
          doc.records.set(key, 'S');
        }
      }
      await doc.save();
    }

    res.json({
      message: `Marked ${sundays.length} Sunday(s) (up to day ${maxAllowedDay}) for ${employees.length} employees`,
      sundays,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to auto-fill Sundays', error: err.message });
  }
});

// POST /api/attendance/mark-holiday - mark a specific date (up to today) as 'H'
router.post('/mark-holiday', async (req, res) => {
  try {
    const { year, month, day } = req.body;
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    const maxAllowedDay = getMaxAllowedDay(y, m);

    if (!y || !m || !d || d < 1) {
      return res.status(400).json({ message: 'Valid year, month, and day are required' });
    }
    if (d > maxAllowedDay) {
      return res.status(400).json({
        message: 'Cannot mark a holiday for a future date',
      });
    }

    const employees = await Employee.find();
    const key = String(d);

    for (const emp of employees) {
      const doc =
        (await Attendance.findOne({ employee: emp._id, year: y, month: m })) ||
        new Attendance({ employee: emp._id, year: y, month: m, records: {} });

      doc.records.set(key, 'H');
      await doc.save();
    }

    res.json({ message: `Marked day ${d} as Holiday for ${employees.length} employees` });
  } catch (err) {
    res.status(500).json({ message: 'Failed to mark holiday', error: err.message });
  }
});

module.exports = router;
