const express = require('express');
const router = express.Router();
const Employee = require('../models/Employee');
const Admin = require('../models/Admin');
const { Attendance } = require('../models/Attendance');
const {
  calculateMonthlySalary,
  getDaysInMonth,
  round2,
} = require('../utils/salaryCalculator');
const { generatePayslipPdfBuffer } = require('../utils/payslipPdfGenerator');

function getAdjacentMonths(year, month) {
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return { prevYear, prevMonth, nextYear, nextMonth };
}

// GET /api/salary?year=2026&month=12
router.get('/', async (req, res) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const month = Number(req.query.month) || new Date().getMonth() + 1;
    const daysInMonth = getDaysInMonth(year, month);
    const { prevYear, prevMonth, nextYear, nextMonth } = getAdjacentMonths(year, month);
    const prevMonthLastDay = String(getDaysInMonth(prevYear, prevMonth));

    const [employees, currentAttendances, prevAttendances, nextAttendances] = await Promise.all([
      Employee.find().sort({ empId: 1 }),
      Attendance.find({ year, month }),
      Attendance.find({ year: prevYear, month: prevMonth }),
      Attendance.find({ year: nextYear, month: nextMonth }),
    ]);

    const currentDocMap = new Map(currentAttendances.map((a) => [String(a.employee), a]));
    const prevMap = new Map(prevAttendances.map((a) => [String(a.employee), a.records]));
    const nextMap = new Map(nextAttendances.map((a) => [String(a.employee), a.records]));

    const payroll = employees.map((emp) => {
      const id = String(emp._id);
      const currentDoc = currentDocMap.get(id);
      const records = currentDoc ? currentDoc.records : {};
      const prevRecords = prevMap.get(id);
      const nextRecords = nextMap.get(id);

      const prevMonthLastStatus = prevRecords ? prevRecords.get(prevMonthLastDay) || '' : '';
      const nextMonthFirstStatus = nextRecords ? nextRecords.get('1') || '' : '';

      const salaryReport = calculateMonthlySalary({
        monthlySalary: emp.salary,
        year,
        month,
        records,
        prevMonthLastStatus,
        nextMonthFirstStatus,
        clOverride: currentDoc?.clOverride ?? null,
      });

      const advance = Number(currentDoc?.advance || 0);
      const paymentStatus = currentDoc?.paymentStatus || 'Pending';
      const clOverride = currentDoc?.clOverride ?? null;
      const netPayable = round2(salaryReport.calculatedSalary - advance);

      return {
        employee: emp,
        ...salaryReport,
        advance,
        paymentStatus,
        clOverride,
        netPayable,
      };
    });

    const totals = payroll.reduce(
      (acc, item) => {
        acc.totalBaseSalary = round2(acc.totalBaseSalary + item.monthlySalary);
        acc.totalPayableSalary = round2(acc.totalPayableSalary + item.calculatedSalary);
        acc.totalAdvance = round2(acc.totalAdvance + item.advance);
        acc.totalNetPayable = round2(acc.totalNetPayable + item.netPayable);
        acc.totalDeductions = round2(acc.totalDeductions + item.deductionAmount);
        acc.totalSandwichedDays +=
          item.breakdown.sandwichedSundays + item.breakdown.sandwichedHolidays;
        return acc;
      },
      {
        totalBaseSalary: 0,
        totalPayableSalary: 0,
        totalAdvance: 0,
        totalNetPayable: 0,
        totalDeductions: 0,
        totalSandwichedDays: 0,
      }
    );

    const adminDoc = await Admin.findOne().select('hrEmail hrPhone');
    const hrContact = {
      hrEmail: adminDoc?.hrEmail || '',
      hrPhone: adminDoc?.hrPhone || '',
    };

    res.json({
      year,
      month,
      daysInMonth,
      employeeCount: employees.length,
      hrContact,
      totals,
      payroll,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to calculate salary', error: err.message });
  }
});

// PUT /api/salary/:employeeId/meta - update paymentStatus, advance, and clOverride for an employee's month
router.put('/:employeeId/meta', async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { year, month, paymentStatus, advance, clOverride } = req.body;

    if (!year || !month) {
      return res.status(400).json({ message: 'year and month are required' });
    }

    const update = {};
    if (paymentStatus !== undefined && ['Pending', 'Paid'].includes(paymentStatus)) {
      update.paymentStatus = paymentStatus;
    }
    if (advance !== undefined) {
      const advNum = Number(advance);
      update.advance = Number.isNaN(advNum) || advNum < 0 ? 0 : advNum;
    }
    if (clOverride !== undefined) {
      if (clOverride === null || clOverride === '') {
        update.clOverride = null;
      } else {
        const clNum = Number(clOverride);
        update.clOverride = Number.isNaN(clNum) || clNum < 0 ? 0 : clNum;
      }
    }

    const doc = await Attendance.findOneAndUpdate(
      { employee: employeeId, year: Number(year), month: Number(month) },
      { $set: update },
      { new: true, upsert: true }
    );

    res.json({
      employee: employeeId,
      year: Number(year),
      month: Number(month),
      paymentStatus: doc.paymentStatus,
      advance: doc.advance,
      clOverride: doc.clOverride,
    });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update salary status/advance', error: err.message });
  }
});

// GET /api/salary/:employeeId/pdf?year=&month= - Server-generated tamper-proof A4 PDF
router.get('/:employeeId/pdf', async (req, res) => {
  try {
    const { employeeId } = req.params;
    const year = Number(req.query.year) || new Date().getFullYear();
    const month = Number(req.query.month) || new Date().getMonth() + 1;

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    const { prevYear, prevMonth, nextYear, nextMonth } = getAdjacentMonths(year, month);
    const prevMonthLastDay = String(getDaysInMonth(prevYear, prevMonth));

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
      prevMonthLastStatus: prevDoc ? prevDoc.records.get(prevMonthLastDay) || '' : '',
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
      { employee, ...salaryReport, advance, paymentStatus, netPayable },
      { hrContact }
    );

    const filename = `Techneest-Payslip-${employee.empId}-${year}-${String(month).padStart(2, '0')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (err) {
    res.status(500).json({ message: 'Failed to generate PDF payslip', error: err.message });
  }
});

module.exports = router;
