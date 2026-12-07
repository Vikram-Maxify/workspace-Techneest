# StaffPay — Employee, Attendance & Salary Management Software (MERN)

Built with **React (Vite)**, **Node.js + Express**, and **MongoDB (Mongoose)**.

## Features
- **Add / Manage Employees**: Name, Employee ID, Monthly Salary, Joining Date, Designation, Phone, and Bank Account Details (Bank Name, Account Holder, Account Number, IFSC Code, Branch).
- **Monthly Attendance Management**: Mark daily attendance up to the last date of the month (`28`, `29`, `30`, or `31`) with statuses:
  - `P` — Present
  - `A` — Absent
  - `H` — Holiday
  - `S` — Sunday (includes 1-click Auto-Fill Sundays)
  - `CL` — Casual Leave
  - `HD` — Half Day
- **Automatic Salary Calculation**:
  - `Per Day Salary = Monthly Salary / Exact Days in Month (30, 31, 28, or 29)`
  - **Sandwich Rule (Sunday & Holiday)**: If an employee is Absent (`A`) on both Saturday and Monday, that Sunday is counted as Absent. Same rule applies to Holidays (or consecutive Sunday/Holiday blocks) sandwiched between two Absents.
  - **Half Day Rule**: 2 Half Days (`HD`) = 1 Present Day (`HD × 0.5`).
  - `Payable Days = Present + Paid Sundays + Paid Holidays + CL + (Half Days × 0.5)`
  - Printable **Salary Slip** (with Bank Account details) and **CSV Export**.

## Quick Start
1. Configure MongoDB in `server/.env` (`MONGODB_URI`). If local MongoDB is not running and `ALLOW_EMBEDDED_DB_FALLBACK=true`, the server automatically starts a local persistent embedded MongoDB instance for development.
2. Start Backend:
   ```bash
   cd server
   npm run dev
   ```
3. Start Frontend (in another terminal):
   ```bash
   cd client
   npm run dev
   ```
4. Open `http://localhost:5173` in your browser.
