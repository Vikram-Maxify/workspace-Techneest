require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDB, disconnectDB } = require('./config/db');
const { adminAuthRoutes, requireAdminAuth, ensureDefaultAdmin } = require('./routes/adminAuthRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const salaryRoutes = require('./routes/salaryRoutes');
const employeePortalRoutes = require('./routes/employeePortalRoutes');
const workLogRoutes = require('./routes/workLogRoutes');
const verifySlipRoutes = require('./routes/verifySlipRoutes'); // Commented out per user request

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

let dbInfo = { mode: 'connecting' };

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', dbMode: dbInfo.mode });
});

// Public / Auth routes
app.use('/api/admin-auth', adminAuthRoutes);
app.use('/api/employee-portal', employeePortalRoutes);
// app.use('/api/verify-slip', verifySlipRoutes); // Temporarily disabled per user request

// Protected Admin routes
app.use('/api/employees', requireAdminAuth, employeeRoutes);
app.use('/api/attendance', requireAdminAuth, attendanceRoutes);
app.use('/api/salary', requireAdminAuth, salaryRoutes);
app.use('/api/worklogs', requireAdminAuth, workLogRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal server error', error: err.message });
});

async function start() {
  dbInfo = await connectDB();
  await ensureDefaultAdmin();

  const server = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
