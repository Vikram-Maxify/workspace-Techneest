const express = require('express');
const router = express.Router();
const Admin = require('../models/Admin');
const { hashPassword, verifyPassword, signToken, verifyToken } = require('../utils/auth');

async function ensureDefaultAdmin() {
  const email = String(process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = String(process.env.ADMIN_PASSWORD || '').trim();
  if (!email || !password) return;

  const existingCount = await Admin.countDocuments();
  if (existingCount === 0) {
    await Admin.create({
      name: 'Techneest Manager',
      email,
      passwordHash: hashPassword(password),
    });
    console.log('Initial admin account seeded in MongoDB from environment configuration.');
  }
}

async function requireAdminAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const payload = verifyToken(token);
    if (!payload || payload.role !== 'admin' || !payload.sub) {
      return res.status(401).json({ message: 'Admin authentication required. Please login.' });
    }
    const admin = await Admin.findById(payload.sub);
    if (!admin) {
      return res.status(401).json({ message: 'Admin account not found' });
    }
    req.admin = admin;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session' });
  }
}

// POST /api/admin-auth/login
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const admin = await Admin.findOne({ email }).select('+passwordHash');
    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = signToken({
      sub: String(admin._id),
      email: admin.email,
      role: 'admin',
    });

    res.json({
      token,
      admin: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Login failed', error: err.message });
  }
});

// GET /api/admin-auth/me
router.get('/me', requireAdminAuth, (req, res) => {
  res.json({ admin: req.admin });
});

// GET /api/admin-auth/hr-contact
router.get('/hr-contact', requireAdminAuth, (req, res) => {
  res.json({
    hrEmail: req.admin.hrEmail || '',
    hrPhone: req.admin.hrPhone || '',
  });
});

// PUT /api/admin-auth/hr-contact
router.put('/hr-contact', requireAdminAuth, async (req, res) => {
  try {
    const hrEmail = String(req.body.hrEmail || '').trim();
    const hrPhone = String(req.body.hrPhone || '').trim();
    req.admin.hrEmail = hrEmail;
    req.admin.hrPhone = hrPhone;
    await req.admin.save();
    res.json({
      message: 'HR contact details saved successfully',
      hrEmail: req.admin.hrEmail,
      hrPhone: req.admin.hrPhone,
    });
  } catch (err) {
    res.status(400).json({ message: 'Failed to save HR contact details', error: err.message });
  }
});

module.exports = {
  adminAuthRoutes: router,
  requireAdminAuth,
  ensureDefaultAdmin,
};
