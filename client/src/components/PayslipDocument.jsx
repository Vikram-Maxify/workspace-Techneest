import React from 'react';
import {
  User,
  Landmark,
  CalendarDays,
  Coins,
  Tag,
  Wallet,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { formatINR, formatDate, getMonthName, numberToIndianWords } from '../utils/constants';

function formatNumberIN(num, maxDecimals = 0) {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: maxDecimals,
    minimumFractionDigits: 0,
  }).format(Number(num || 0));
}

function formatINRFixed(num) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(num || 0));
}

export default function PayslipDocument({ slip, month, year, hrContact }) {
  if (!slip) return null;

  const isPaid = slip.paymentStatus === 'Paid';
  const contact = hrContact || slip.hrContact || {};
  const hrEmail = (contact.hrEmail || '').trim();
  const hrPhone = (contact.hrPhone || '').trim();

  return (
    <div className="payslip-sheet">
      {/* Decorative subtle top-right wave */}
      <svg
        className="ps-wave-top"
        viewBox="0 0 600 120"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M140,0 C260,55 430,20 600,75 L600,0 Z"
          fill="url(#psTopGrad)"
          opacity="0.22"
        />
        <path
          d="M280,0 C390,45 500,15 600,55 L600,0 Z"
          fill="url(#psTopGrad)"
          opacity="0.18"
        />
        <defs>
          <linearGradient id="psTopGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#93c5fd" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
      </svg>

      <div className="ps-inner">
        {/* Top Company Header */}
        <div className="ps-header">
          <div className="ps-company">
            <img src="/techneest-logo.png" alt="Techneest" className="ps-logo" />
            <div className="ps-company-divider" />
            <div>
              <div className="ps-company-name">TECHNEEST</div>
              <div className="ps-company-sub">Employee Payroll &amp; HR Department</div>
            </div>
          </div>
        </div>

        {/* PAYSLIP Title + Paid Badge Row */}
        <div className="ps-title-row">
          <div className="ps-title-left">
            <div className="ps-title-bar" />
            <div>
              <div className="ps-doc-title">PAYSLIP</div>
              <div className="ps-period">
                {getMonthName(month)} {year}
              </div>
            </div>
          </div>
          <div className={`ps-status-pill ${isPaid ? 'paid' : 'pending'}`}>
            {isPaid ? <CheckCircle2 size={15} /> : <Clock size={15} />}
            <span>{(slip.paymentStatus || 'Pending').toUpperCase()}</span>
          </div>
        </div>

        <div className="ps-accent-bar" />

        {/* Employee & Bank Details Cards */}
        <div className="ps-info-grid">
          <div className="ps-info-card">
            <div className="ps-card-head">
              <span className="ps-head-icon">
                <User size={13} />
              </span>
              <span>EMPLOYEE DETAILS</span>
            </div>
            <div className="ps-card-body">
              <div className="ps-kv-row">
                <span className="ps-k">Employee Name</span>
                <span className="ps-colon">:</span>
                <strong className="ps-v">{slip.employee.name}</strong>
              </div>
              <div className="ps-kv-row">
                <span className="ps-k">Employee ID</span>
                <span className="ps-colon">:</span>
                <strong className="ps-v">{slip.employee.empId}</strong>
              </div>
              <div className="ps-kv-row">
                <span className="ps-k">Designation</span>
                <span className="ps-colon">:</span>
                <strong className="ps-v">{slip.employee.designation || 'Staff'}</strong>
              </div>
              <div className="ps-kv-row">
                <span className="ps-k">Joining Date</span>
                <span className="ps-colon">:</span>
                <strong className="ps-v">{formatDate(slip.employee.joiningDate)}</strong>
              </div>
              <div className="ps-kv-row">
                <span className="ps-k">Phone</span>
                <span className="ps-colon">:</span>
                <strong className="ps-v">{slip.employee.phone || '—'}</strong>
              </div>
            </div>
          </div>

          <div className="ps-info-card">
            <div className="ps-card-head">
              <span className="ps-head-icon">
                <Landmark size={13} />
              </span>
              <span>BANK &amp; PAYMENT DETAILS</span>
            </div>
            <div className="ps-card-body">
              <div className="ps-kv-row">
                <span className="ps-k">Bank Name</span>
                <span className="ps-colon">:</span>
                <strong className="ps-v">{slip.employee.accountDetails?.bankName || '—'}</strong>
              </div>
              <div className="ps-kv-row">
                <span className="ps-k">Account Holder</span>
                <span className="ps-colon">:</span>
                <strong className="ps-v">
                  {slip.employee.accountDetails?.accountHolderName || slip.employee.name}
                </strong>
              </div>
              <div className="ps-kv-row">
                <span className="ps-k">Account Number</span>
                <span className="ps-colon">:</span>
                <strong className="ps-v">
                  {slip.employee.accountDetails?.accountNumber || '—'}
                </strong>
              </div>
              <div className="ps-kv-row">
                <span className="ps-k">IFSC Code</span>
                <span className="ps-colon">:</span>
                <strong className="ps-v">{slip.employee.accountDetails?.ifscCode || '—'}</strong>
              </div>
              <div className="ps-kv-row">
                <span className="ps-k">Branch</span>
                <span className="ps-colon">:</span>
                <strong className="ps-v">{slip.employee.accountDetails?.branchName || '—'}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Attendance Summary Card */}
        <div className="ps-att-card">
          <div className="ps-card-head">
            <span className="ps-head-icon">
              <CalendarDays size={13} />
            </span>
            <span>ATTENDANCE SUMMARY</span>
          </div>
          <div className="ps-att-strip">
            <div className="ps-att-box">
              <span>Month Days</span>
              <strong>{slip.daysInMonth}</strong>
            </div>
            <div className="ps-att-box">
              <span>Present</span>
              <strong>{slip.breakdown.presentDays}</strong>
            </div>
            <div className="ps-att-box">
              <span>WFH</span>
              <strong>{slip.breakdown.wfhDays || 0}</strong>
            </div>
            <div className="ps-att-box">
              <span>Sundays</span>
              <strong>{slip.breakdown.paidSundays}</strong>
            </div>
            <div className="ps-att-box">
              <span>Holidays</span>
              <strong>{slip.breakdown.paidHolidays}</strong>
            </div>
            <div className="ps-att-box">
              <span>CL</span>
              <strong>{slip.breakdown.clDays}</strong>
            </div>
            <div className="ps-att-box">
              <span>Half Day</span>
              <strong>{slip.breakdown.halfDayPresentEquivalent}</strong>
            </div>
            <div className="ps-att-box danger">
              <span>Absent</span>
              <strong>{slip.breakdown.effectiveAbsentDays}</strong>
            </div>
            <div className="ps-att-box highlight">
              <span>Payable Days</span>
              <strong>{slip.breakdown.totalPayableDays}</strong>
            </div>
          </div>
        </div>

        {slip.sandwichedDays?.length > 0 && (
          <div className="ps-sandwich-note">
            * Sandwich Rule applied on day(s):{' '}
            <strong>{slip.sandwichedDays.map((s) => s.day).join(', ')}</strong> (counted under
            Absent).
          </div>
        )}

        {/* Earnings vs Deductions Cards */}
        <div className="ps-ed-grid">
          <div className="ps-ed-card">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>
                    <span className="ps-th-icon">
                      <Coins size={13} /> EARNINGS
                    </span>
                  </th>
                  <th className="num">AMOUNT (₹)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Monthly Base Salary</td>
                  <td className="num">{formatINR(slip.monthlySalary)}</td>
                </tr>
                <tr>
                  <td>Per-Day Rate (÷ {slip.daysInMonth} days)</td>
                  <td className="num">{formatNumberIN(slip.perDaySalary, 2)}</td>
                </tr>
                <tr>
                  <td>Earned Salary ({slip.breakdown.totalPayableDays} payable days)</td>
                  <td className="num" style={{ fontWeight: 700 }}>
                    {formatINR(Math.round(slip.calculatedSalary))}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td>Gross Earned</td>
                  <td className="num">{formatINRFixed(Math.round(slip.calculatedSalary))}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="ps-ed-card">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>
                    <span className="ps-th-icon">
                      <Tag size={13} /> DEDUCTIONS
                    </span>
                  </th>
                  <th className="num">AMOUNT (₹)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Absent / Leave Adjustment</td>
                  <td className="num">
                    {slip.deductionAmount > 0
                      ? formatNumberIN(Math.round(slip.deductionAmount))
                      : '0'}
                  </td>
                </tr>
                <tr>
                  <td>Salary Advance</td>
                  <td className="num">
                    {slip.advance > 0 ? formatNumberIN(slip.advance) : '0'}
                  </td>
                </tr>
                <tr>
                  <td>Other Deductions</td>
                  <td className="num">0</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td>Total Advance Deducted</td>
                  <td className="num" style={{ color: '#dc2626' }}>
                    {formatINRFixed(slip.advance || 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Net Payable Emerald Banner */}
        <div className="ps-net-box">
          <div className="ps-net-left">
            <div className="ps-wallet-icon">
              <Wallet size={24} />
            </div>
            <div>
              <div className="ps-net-label">NET PAYABLE SALARY</div>
              <div className="ps-net-words">
                {numberToIndianWords(Math.round(slip.netPayable))}
              </div>
            </div>
          </div>
          <div className="ps-net-divider" />
          <div className="ps-net-amount">{formatINRFixed(Math.round(slip.netPayable))}</div>
        </div>

        {/* HR Contact Details (if configured by Admin) */}
        {(hrEmail || hrPhone) && (
          <div className="ps-hr-contact-box">
            <span className="ps-hr-label">HR DEPARTMENT CONTACT</span>
            <div className="ps-hr-values">
              {hrEmail && (
                <span>
                  Email: <strong>{hrEmail}</strong>
                </span>
              )}
              {hrEmail && hrPhone && <span className="ps-hr-sep">|</span>}
              {hrPhone && (
                <span>
                  Phone: <strong>{hrPhone}</strong>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Signatures & Footer */}
        <div className="ps-footer">
          <div className="ps-sign-box">
            <div className="ps-sign-line" />
            <span>Employee Signature</span>
          </div>
          <div className="ps-gen-note">
            Generated on {formatDate(new Date().toISOString())}
            <br />
            Techneest Employee Management System
          </div>
          <div className="ps-sign-box">
            <div className="ps-sign-line" />
            <span>Authorized Signature</span>
          </div>
        </div>
      </div>

      {/* Bottom Wave Accent */}
      <svg
        className="ps-wave-bottom"
        viewBox="0 0 800 34"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,18 C180,38 420,2 800,14 L800,34 L0,34 Z"
          fill="url(#psBotGrad)"
        />
        <defs>
          <linearGradient id="psBotGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#152d57" />
            <stop offset="60%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#14b8a6" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
