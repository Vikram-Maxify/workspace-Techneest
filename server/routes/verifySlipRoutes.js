const express = require('express');
const router = express.Router();
const Employee = require('../models/Employee');
const { Attendance } = require('../models/Attendance');
const { calculateMonthlySalary, getDaysInMonth, round2 } = require('../utils/salaryCalculator');
const {
  decodeVerificationToken,
  computeSlipSignature,
  createVerificationToken,
} = require('../utils/payslipPdfGenerator');

// Public endpoint: GET /api/verify-slip?code=<token>
router.get('/', async (req, res) => {
  try {
    const code = String(req.query.code || '').trim();
    if (!code) {
      return res.status(400).json({ valid: false, message: 'Verification code is required' });
    }

    const decoded = decodeVerificationToken(code);
    if (!decoded) {
      return res.status(400).json({ valid: false, message: 'Invalid verification code format' });
    }

    const employee = await Employee.findById(decoded.eid);
    if (!employee) {
      return res.status(404).json({ valid: false, message: 'Employee record not found' });
    }

    const year = Number(decoded.y);
    const month = Number(decoded.m);
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    const prevLastDay = String(getDaysInMonth(prevYear, prevMonth));

    const [currentDoc, prevDoc, nextDoc] = await Promise.all([
      Attendance.findOne({ employee: employee._id, year, month }),
      Attendance.findOne({ employee: employee._id, year: prevYear, month: prevMonth }),
      Attendance.findOne({ employee: employee._id, year: nextYear, month: nextMonth }),
    ]);

    const salaryReport = calculateMonthlySalary({
      monthlySalary: employee.salary,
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

    const expectedSig = computeSlipSignature({
      employeeId: employee._id,
      year,
      month,
      netPayable,
      totalPayableDays: salaryReport.breakdown.totalPayableDays,
    });

    const { displayId } = createVerificationToken({
      employeeId: employee._id,
      empId: employee.empId,
      year,
      month,
      netPayable,
      totalPayableDays: salaryReport.breakdown.totalPayableDays,
    });

    if (decoded.sig !== expectedSig) {
      return res.json({
        valid: false,
        tamperedOrOutdated: true,
        message:
          'Signature mismatch: This payslip was either modified or payroll data has changed since it was generated.',
      });
    }

    res.json({
      valid: true,
      message: 'Official Techneest Payslip Verified Successfully',
      verifiedData: {
        displayId,
        employeeName: employee.name,
        empId: employee.empId,
        designation: employee.designation || 'Staff',
        year,
        month,
        daysInMonth: salaryReport.daysInMonth,
        totalPayableDays: salaryReport.breakdown.totalPayableDays,
        monthlySalary: salaryReport.monthlySalary,
        calculatedSalary: Math.round(salaryReport.calculatedSalary),
        advance,
        netPayable: Math.round(netPayable),
        paymentStatus,
      },
    });
  } catch (err) {
    res.status(500).json({ valid: false, message: 'Verification error', error: err.message });
  }
});

module.exports = router;
