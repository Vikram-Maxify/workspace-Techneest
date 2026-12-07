const express = require('express');
const router = express.Router();
const Employee = require('../models/Employee');
const { Attendance } = require('../models/Attendance');
const WorkLog = require('../models/WorkLog');
const { hashPassword, normalizePhone } = require('../utils/auth');

// GET /api/employees - list all employees
router.get('/', async (req, res) => {
  try {
    const employees = await Employee.find().sort({ createdAt: -1 });
    res.json(employees);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch employees', error: err.message });
  }
});

// GET /api/employees/:id - single employee
router.get('/:id', async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    res.json(employee);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch employee', error: err.message });
  }
});

// POST /api/employees - create employee (with phone + password login credentials)
router.post('/', async (req, res) => {
  try {
    const { name, empId, salary, joiningDate, designation, phone, password, accountDetails } =
      req.body;

    if (!name || !empId || salary === undefined || !joiningDate) {
      return res.status(400).json({
        message: 'Name, Employee ID, Salary, and Joining Date are required',
      });
    }

    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone) {
      return res.status(400).json({
        message: 'Phone number is required (used for Employee Login)',
      });
    }
    if (!password || String(password).trim().length < 4) {
      return res.status(400).json({
        message: 'Password (minimum 4 characters) is required for Employee Login',
      });
    }

    const existingId = await Employee.findOne({ empId: empId.trim().toUpperCase() });
    if (existingId) {
      return res.status(409).json({ message: `Employee ID "${empId}" already exists` });
    }

    const existingPhone = await Employee.findOne({ phone: cleanPhone });
    if (existingPhone) {
      return res.status(409).json({
        message: `Phone number "${cleanPhone}" is already registered to another employee`,
      });
    }

    const employee = await Employee.create({
      name,
      empId,
      salary: Number(salary),
      joiningDate,
      designation: designation || '',
      phone: cleanPhone,
      passwordHash: hashPassword(String(password).trim()),
      hasLoginCredentials: true,
      mustChangePassword: true,
      accountDetails: {
        bankName: accountDetails?.bankName || '',
        accountHolderName: accountDetails?.accountHolderName || name,
        accountNumber: accountDetails?.accountNumber || '',
        ifscCode: accountDetails?.ifscCode || '',
        branchName: accountDetails?.branchName || '',
      },
    });

    const safeEmployee = await Employee.findById(employee._id);
    res.status(201).json(safeEmployee);
  } catch (err) {
    res.status(400).json({ message: 'Failed to create employee', error: err.message });
  }
});

// PUT /api/employees/:id - update employee
router.put('/:id', async (req, res) => {
  try {
    const {
      name,
      empId,
      salary,
      joiningDate,
      designation,
      phone,
      password,
      accountDetails,
      isActive,
    } = req.body;

    const employee = await Employee.findById(req.params.id).select('+passwordHash');
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    if (empId && empId.trim().toUpperCase() !== employee.empId) {
      const duplicate = await Employee.findOne({
        empId: empId.trim().toUpperCase(),
        _id: { $ne: employee._id },
      });
      if (duplicate) {
        return res.status(409).json({ message: `Employee ID "${empId}" already exists` });
      }
    }

    if (phone !== undefined) {
      const cleanPhone = normalizePhone(phone);
      if (cleanPhone && cleanPhone !== employee.phone) {
        const dupPhone = await Employee.findOne({
          phone: cleanPhone,
          _id: { $ne: employee._id },
        });
        if (dupPhone) {
          return res.status(409).json({
            message: `Phone number "${cleanPhone}" is already registered to another employee`,
          });
        }
      }
      employee.phone = cleanPhone;
    }

    if (password && String(password).trim().length > 0) {
      if (String(password).trim().length < 4) {
        return res.status(400).json({ message: 'Password must be at least 4 characters' });
      }
      employee.passwordHash = hashPassword(String(password).trim());
      employee.hasLoginCredentials = true;
    }

    if (name !== undefined) employee.name = name;
    if (empId !== undefined) employee.empId = empId;
    if (salary !== undefined) employee.salary = Number(salary);
    if (joiningDate !== undefined) employee.joiningDate = joiningDate;
    if (designation !== undefined) employee.designation = designation;
    if (isActive !== undefined) employee.isActive = isActive;
    if (accountDetails !== undefined) {
      employee.accountDetails = {
        bankName: accountDetails.bankName || '',
        accountHolderName: accountDetails.accountHolderName || employee.name,
        accountNumber: accountDetails.accountNumber || '',
        ifscCode: accountDetails.ifscCode || '',
        branchName: accountDetails.branchName || '',
      };
    }

    await employee.save();
    const safeEmployee = await Employee.findById(employee._id);
    res.json(safeEmployee);
  } catch (err) {
    res.status(400).json({ message: 'Failed to update employee', error: err.message });
  }
});

// DELETE /api/employees/:id - delete employee, their attendance & work logs
router.delete('/:id', async (req, res) => {
  try {
    const employee = await Employee.findByIdAndDelete(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    await Promise.all([
      Attendance.deleteMany({ employee: employee._id }),
      WorkLog.deleteMany({ employee: employee._id }),
    ]);
    res.json({ message: 'Employee deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete employee', error: err.message });
  }
});

module.exports = router;
