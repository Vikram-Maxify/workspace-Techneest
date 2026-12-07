import React from 'react';
import { Users, CalendarDays, IndianRupee, ArrowRight, ShieldCheck } from 'lucide-react';
import { formatINR, getMonthName } from '../utils/constants';

export default function Dashboard({ employees, salarySummary, year, month, onNavigate }) {
  const totalMonthlyBase = employees.reduce((sum, e) => sum + Number(e.salary || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h2>Techneest Employee Management</h2>
          <p>
            Dashboard Overview — {getMonthName(month)} {year}
          </p>
        </div>
        <div className="toolbar">
          <button className="btn btn-primary" onClick={() => onNavigate('employees')}>
            Manage Employees <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Employees</div>
            <div className="stat-value">{employees.length}</div>
            <div className="stat-sub">Active staff registered</div>
          </div>
          <div className="stat-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
            <Users size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">Monthly Base Payroll</div>
            <div className="stat-value">{formatINR(totalMonthlyBase)}</div>
            <div className="stat-sub">Fixed monthly salaries</div>
          </div>
          <div className="stat-icon" style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <IndianRupee size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">Calculated Payable ({getMonthName(month)})</div>
            <div className="stat-value" style={{ color: '#059669' }}>
              {formatINR(salarySummary?.totals?.totalPayableSalary || 0)}
            </div>
            <div className="stat-sub">
              {salarySummary?.daysInMonth || new Date(year, month, 0).getDate()} days in month
            </div>
          </div>
          <div className="stat-icon" style={{ background: '#d1fae5', color: '#059669' }}>
            <CalendarDays size={22} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} color="#4f46e5" /> Active Payroll & Attendance Rules
          </h3>
        </div>
        <div className="card-body">
          <div className="form-grid">
            <div style={{ padding: 14, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>1. Per-Day Salary Rate</div>
              <p style={{ fontSize: 13, color: '#475569' }}>
                Monthly salary is divided by the exact days in the selected month (28, 29, 30, or 31).
              </p>
            </div>
            <div style={{ padding: 14, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>2. Sandwich Rule (Sunday & Holiday)</div>
              <p style={{ fontSize: 13, color: '#475569' }}>
                If an employee is Absent (A) on both Saturday & Monday, Sunday is counted as Absent. Same rule applies for Holidays between two Absents.
              </p>
            </div>
            <div style={{ padding: 14, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>3. Half Day & CL Calculation</div>
              <p style={{ fontSize: 13, color: '#475569' }}>
                2 Half Days (HD) = 1 Present Day (0.5 day each). Present (P), Paid Sunday (S), Paid Holiday (H), and Casual Leave (CL) count as 1 full day.
              </p>
            </div>
          </div>

          <div style={{ marginTop: 18, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button className="btn btn-primary" onClick={() => onNavigate('attendance')}>
              Open Attendance Sheet
            </button>
            <button className="btn btn-secondary" onClick={() => onNavigate('salary')}>
              View Salary Sheet & Slips
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
