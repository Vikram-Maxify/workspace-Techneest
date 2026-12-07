const express = require('express');
const router = express.Router();
const Employee = require('../models/Employee');
const Admin = require('../models/Admin');
const { Attendance } = require('../models/Attendance');
const WorkLog = require('../models/WorkLog');
const { verifyPassword, hashPassword, signToken, verifyToken, normalizePhone } = require('../utils/auth');
const {
  calculateMonthlySalary,
  getDaysInMonth,
  getSundaysInMonth,
  round2,
} = require('../utils/salaryCalculator');
const { generatePayslipPdfBuffer } = require('../utils/payslipPdfGenerator');

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function mapToObject(map) {
  const obj = {};
  if (!map) return obj;
  for (const [k, v] of map.entries()) {
    obj[k] = v;
  }
  return obj;
}

// POST /api/employee-portal/login
router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body;
    const cleanPhone = normalizePhone(phone);

    if (!cleanPhone || !password) {
      return res.status(400).json({ message: 'Phone number and password are required' });
    }

    const employee = await Employee.findOne({ phone: cleanPhone }).select('+passwordHash');
    if (!employee || !employee.passwordHash) {
      return res.status(401).json({ message: 'Invalid phone number or password' });
    }

    const isMatch = verifyPassword(String(password).trim(), employee.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid phone number or password' });
    }

    const token = signToken({
      sub: String(employee._id),
      empId: employee.empId,
      role: 'employee',
    });

    const safeEmployee = await Employee.findById(employee._id);
    res.json({ token, employee: safeEmployee });
  } catch (err) {
    res.status(500).json({ message: 'Login failed', error: err.message });
  }
});

// Middleware: authenticate employee bearer token
async function requireEmployeeAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const payload = verifyToken(token);
    if (!payload || payload.role !== 'employee' || !payload.sub) {
      return res.status(401).json({ message: 'Unauthorized. Please login again.' });
    }

    const employee = await Employee.findById(payload.sub);
    if (!employee) {
      return res.status(401).json({ message: 'Employee account not found' });
    }

    req.employee = employee;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Authentication error' });
  }
}

router.use(requireEmployeeAuth);

// POST /api/employee-portal/change-password
router.post('/change-password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    if (String(newPassword).trim().length < 4) {
      return res.status(400).json({ message: 'New password must be at least 4 characters' });
    }
    if (String(currentPassword).trim() === String(newPassword).trim()) {
      return res
        .status(400)
        .json({ message: 'New password must be different from your current password' });
    }

    const empWithHash = await Employee.findById(req.employee._id).select('+passwordHash');
    if (!empWithHash || !verifyPassword(String(currentPassword).trim(), empWithHash.passwordHash)) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    empWithHash.passwordHash = hashPassword(String(newPassword).trim());
    empWithHash.mustChangePassword = false;
    await empWithHash.save();

    const safeEmployee = await Employee.findById(empWithHash._id);
    res.json({ message: 'Password changed successfully!', employee: safeEmployee });
  } catch (err) {
    res.status(500).json({ message: 'Failed to change password', error: err.message });
  }
});

// Middleware: block portal actions until first-time password change is completed
function requirePasswordChanged(req, res, next) {
  if (req.employee?.mustChangePassword) {
    return res.status(403).json({
      message: 'Please change your password first before accessing the portal.',
      code: 'MUST_CHANGE_PASSWORD',
    });
  }
  next();
}

// GET /api/employee-portal/me
router.get('/me', async (req, res) => {
  try {
    const today = getTodayDateString();
    const [activeSession, todayLogs] = await Promise.all([
      WorkLog.findOne({ employee: req.employee._id, status: 'Working' }).sort({ startTime: -1 }),
      WorkLog.find({ employee: req.employee._id, date: today }).sort({ startTime: -1 }),
    ]);

    res.json({
      employee: req.employee,
      today,
      activeSession,
      todayLogs,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load profile', error: err.message });
  }
});

router.use(requirePasswordChanged);

// GET /api/employee-portal/attendance?year=&month=
router.get('/attendance', async (req, res) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const month = Number(req.query.month) || new Date().getMonth() + 1;
    const daysInMonth = getDaysInMonth(year, month);
    const sundays = getSundaysInMonth(year, month);

    const doc = await Attendance.findOne({ employee: req.employee._id, year, month });
    const records = doc ? mapToObject(doc.records) : {};

    res.json({
      year,
      month,
      daysInMonth,
      sundays,
      records,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load attendance', error: err.message });
  }
});

// GET /api/employee-portal/salary?year=&month=
router.get('/salary', async (req, res) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const month = Number(req.query.month) || new Date().getMonth() + 1;
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    const prevLastDay = String(getDaysInMonth(prevYear, prevMonth));

    const [currentDoc, prevDoc, nextDoc] = await Promise.all([
      Attendance.findOne({ employee: req.employee._id, year, month }),
      Attendance.findOne({ employee: req.employee._id, year: prevYear, month: prevMonth }),
      Attendance.findOne({ employee: req.employee._id, year: nextYear, month: nextMonth }),
    ]);

    const salaryReport = calculateMonthlySalary({
      monthlySalary: req.employee.salary,
      year,
      month,
      records: currentDoc ? currentDoc.records : {},
      prevMonthLastStatus: prevDoc ? prevDoc.records.get(prevLastDay) || '' : '',
      nextMonthFirstStatus: nextDoc ? nextDoc.records.get('1') || '' : '',
      clOverride: currentDoc?.clOverride ?? null,
    });

    const advance = Number(currentDoc?.advance || 0);
    const paymentStatus = currentDoc?.paymentStatus || 'Pending';
    const netPayable = round2(salaryReport.calculatedSalary - advance);

    const adminDoc = await Admin.findOne().select('hrEmail hrPhone');
    const hrContact = {
      hrEmail: adminDoc?.hrEmail || '',
      hrPhone: adminDoc?.hrPhone || '',
    };

    res.json({
      employee: req.employee,
      ...salaryReport,
      advance,
      paymentStatus,
      netPayable,
      hrContact,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load salary slip', error: err.message });
  }
});

// GET /api/employee-portal/salary/pdf?year=&month= - Tamper-proof official PDF directly from server
router.get('/salary/pdf', async (req, res) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const month = Number(req.query.month) || new Date().getMonth() + 1;
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    const prevLastDay = String(getDaysInMonth(prevYear, prevMonth));

    const [currentDoc, prevDoc, nextDoc] = await Promise.all([
      Attendance.findOne({ employee: req.employee._id, year, month }),
      Attendance.findOne({ employee: req.employee._id, year: prevYear, month: prevMonth }),
      Attendance.findOne({ employee: req.employee._id, year: nextYear, month: nextMonth }),
    ]);

    const salaryReport = calculateMonthlySalary({
      monthlySalary: req.employee.salary,
      year,
      month,
      records: currentDoc ? currentDoc.records : {},
      prevMonthLastStatus: prevDoc ? prevDoc.records.get(prevLastDay) || '' : '',
      nextMonthFirstStatus: nextDoc ? nextDoc.records.get('1') || '' : '',
      clOverride: currentDoc?.clOverride ?? null,
    });

    const advance = Number(currentDoc?.advance || 0);
    const paymentStatus = currentDoc?.paymentStatus || 'Pending';
    const netPayable = round2(salaryReport.calculatedSalary - advance);

    const adminDoc = await Admin.findOne().select('hrEmail hrPhone');
    const hrContact = {
      hrEmail: adminDoc?.hrEmail || '',
      hrPhone: adminDoc?.hrPhone || '',
    };
    const pdfBuffer = await generatePayslipPdfBuffer(
      { employee: req.employee, ...salaryReport, advance, paymentStatus, netPayable },
      { hrContact }
    );

    const filename = `Techneest-Payslip-${req.employee.empId}-${year}-${String(month).padStart(2, '0')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (err) {
    res.status(500).json({ message: 'Failed to generate PDF payslip', error: err.message });
  }
});

// GET /api/employee-portal/tasks?year=&month=
router.get('/tasks', async (req, res) => {
  try {
    const filter = { employee: req.employee._id };
    if (req.query.year && req.query.month) {
      const prefix = `${req.query.year}-${String(req.query.month).padStart(2, '0')}`;
      filter.date = { $regex: `^${prefix}` };
    }

    const logs = await WorkLog.find(filter).sort({ date: -1, startTime: -1 }).limit(100);
    const activeSession = await WorkLog.findOne({
      employee: req.employee._id,
      status: 'Working',
    }).sort({ startTime: -1 });

    res.json({ logs, activeSession });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load tasks', error: err.message });
  }
});

// POST /api/employee-portal/tasks/start
router.post('/tasks/start', async (req, res) => {
  try {
    const { startNote } = req.body;
    if (!startNote || !String(startNote).trim()) {
      return res.status(400).json({ message: 'Please write what work you are starting' });
    }

    const existingActive = await WorkLog.findOne({
      employee: req.employee._id,
      status: 'Working',
    });
    if (existingActive) {
      return res.status(400).json({
        message: 'You already have an active work session. Please End Work before starting a new one.',
      });
    }

    const log = await WorkLog.create({
      employee: req.employee._id,
      date: getTodayDateString(),
      startTime: new Date(),
      startNote: String(startNote).trim(),
      status: 'Working',
    });

    res.status(201).json(log);
  } catch (err) {
    res.status(400).json({ message: 'Failed to start work', error: err.message });
  }
});

// POST /api/employee-portal/tasks/:id/end
router.post('/tasks/:id/end', async (req, res) => {
  try {
    const { endNote } = req.body;
    if (!endNote || !String(endNote).trim()) {
      return res.status(400).json({ message: 'Please write what work you completed before ending' });
    }

    const log = await WorkLog.findOne({
      _id: req.params.id,
      employee: req.employee._id,
    });
    if (!log) {
      return res.status(404).json({ message: 'Work session not found' });
    }
    if (log.status === 'Completed') {
      return res.status(400).json({ message: 'This work session is already completed' });
    }

    const endTime = new Date();
    const durationMinutes = Math.max(
      1,
      Math.round((endTime.getTime() - new Date(log.startTime).getTime()) / 60000)
    );

    log.endTime = endTime;
    log.endNote = String(endNote).trim();
    log.durationMinutes = durationMinutes;
    log.status = 'Completed';
    await log.save();

    res.json(log);
  } catch (err) {
    res.status(400).json({ message: 'Failed to end work', error: err.message });
  }
});

module.exports = router;
