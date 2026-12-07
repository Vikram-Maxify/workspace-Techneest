import React, { useEffect, useState, useCallback } from 'react';
import {
  Play,
  Square,
  CalendarCheck2,
  ClipboardList,
  FileText,
  LogOut,
  Clock,
  Download,
  CheckCircle2,
  AlertTriangle,
  Menu,
  X,
} from 'lucide-react';
import { employeeApi, setEmployeeToken } from '../api';
import {
  MONTHS,
  formatINR,
  formatDate,
  getMonthName,
  detectSandwichedDays,
} from '../utils/constants';
import PayslipDocument from './PayslipDocument.jsx';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatTime(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDuration(mins) {
  if (!mins) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function EmployeePortal({ employee: initialEmployee, onLogout, notify }) {
  const now = new Date();
  const [tab, setTab] = useState('tasks'); // 'tasks' | 'attendance' | 'salary'
  const [employee, setEmployee] = useState(initialEmployee);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const [activeSession, setActiveSession] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [startNote, setStartNote] = useState('');
  const [endNote, setEndNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [attendance, setAttendance] = useState(null);
  const [salarySlip, setSalarySlip] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const years = Array.from({ length: 7 }, (_, i) => now.getFullYear() - 2 + i);

  const loadTasksAndMe = useCallback(async () => {
    try {
      const [meRes, taskRes] = await Promise.all([
        employeeApi.getMe(),
        employeeApi.getTasks(year, month),
      ]);
      setEmployee(meRes.employee);
      setActiveSession(taskRes.activeSession || meRes.activeSession || null);
      setTasks(taskRes.logs || []);
    } catch (err) {
      if (err.message.toLowerCase().includes('unauthorized')) {
        setEmployeeToken('');
        onLogout();
      } else {
        notify(err.message, 'error');
      }
    }
  }, [year, month, notify, onLogout]);

  const loadAttendance = useCallback(async () => {
    try {
      const res = await employeeApi.getAttendance(year, month);
      setAttendance(res);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [year, month, notify]);

  const loadSalary = useCallback(async () => {
    try {
      const res = await employeeApi.getSalary(year, month);
      setSalarySlip(res);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [year, month, notify]);

  useEffect(() => {
    loadTasksAndMe();
    loadAttendance();
    loadSalary();
  }, [loadTasksAndMe, loadAttendance, loadSalary]);

  async function handleStartWork(e) {
    e.preventDefault();
    if (!startNote.trim()) {
      notify('Please describe what work you are starting', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await employeeApi.startWork(startNote.trim());
      setStartNote('');
      notify('Work started! Good luck for today.', 'success');
      loadTasksAndMe();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEndWork(e) {
    e.preventDefault();
    if (!activeSession) return;
    if (!endNote.trim()) {
      notify('Please write what tasks you completed before ending work', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await employeeApi.endWork(activeSession._id, endNote.trim());
      setEndNote('');
      notify('Work ended and logged successfully!', 'success');
      loadTasksAndMe();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function handleLogoutClick() {
    setEmployeeToken('');
    onLogout();
  }

  // Group tasks by date
  const tasksByDate = tasks.reduce((acc, log) => {
    if (!acc[log.date]) acc[log.date] = [];
    acc[log.date].push(log);
    return acc;
  }, {});
  const sortedDates = Object.keys(tasksByDate).sort((a, b) => (a < b ? 1 : -1));

  const sandwichedSet = attendance
    ? detectSandwichedDays(attendance.records, attendance.daysInMonth)
    : new Set();

  return (
    <div className="app-shell">
      <header className="mobile-topbar no-print">
        <div className="mobile-topbar-brand">
          <img src="/techneest-logo.png" alt="Techneest" className="mobile-topbar-logo" />
          <span>Techneest Portal</span>
        </div>
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="Toggle navigation"
          onClick={() => setMobileMenuOpen((v) => !v)}
        >
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside className={`sidebar no-print ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="brand">
          <img src="/techneest-logo.png" alt="Techneest" className="brand-logo" />
          <div>
            <h1>Techneest</h1>
            <p>Employee Portal</p>
          </div>
        </div>

        <div className="emp-sidebar-profile">
          <div className="emp-avatar">{(employee?.name || 'E').charAt(0).toUpperCase()}</div>
          <div style={{ minWidth: 0 }}>
            <div className="emp-sp-name">{employee?.name}</div>
            <div className="emp-sp-meta">
              {employee?.empId} • {employee?.designation || 'Staff'}
            </div>
          </div>
        </div>

        <nav className="nav-list">
          <button
            className={`nav-btn ${tab === 'tasks' ? 'active' : ''}`}
            onClick={() => {
              setTab('tasks');
              setMobileMenuOpen(false);
            }}
          >
            <ClipboardList size={18} />
            <span>My Status &amp; Tasks</span>
          </button>
          <button
            className={`nav-btn ${tab === 'attendance' ? 'active' : ''}`}
            onClick={() => {
              setTab('attendance');
              setMobileMenuOpen(false);
            }}
          >
            <CalendarCheck2 size={18} />
            <span>My Attendance</span>
          </button>
          <button
            className={`nav-btn ${tab === 'salary' ? 'active' : ''}`}
            onClick={() => {
              setTab('salary');
              setMobileMenuOpen(false);
            }}
          >
            <FileText size={18} />
            <span>My Salary Slip</span>
          </button>
        </nav>

        <button
          className="nav-btn"
          style={{ color: '#fca5a5' }}
          onClick={() => {
            setMobileMenuOpen(false);
            handleLogoutClick();
          }}
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>
      </aside>

      <main className="main-content">
        {/* Common Month/Year Bar */}
        <div className="page-header no-print">
          <div className="page-title">
            <h2>
              {tab === 'tasks'
                ? `Welcome, ${employee?.name || 'Employee'}`
                : tab === 'attendance'
                ? 'My Monthly Attendance'
                : 'My Salary Slip'}
            </h2>
            <p>
              {employee?.empId} • {getMonthName(month)} {year}
            </p>
          </div>
          <div className="toolbar">
            <select
              className="select"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              className="select"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            {tab === 'salary' && salarySlip && (
              <button
                className="btn btn-primary"
                onClick={async () => {
                  try {
                    await employeeApi.downloadMyPayslipPdf(employee.empId, year, month);
                    notify('Official verified PDF payslip downloaded!', 'success');
                  } catch (err) {
                    notify(err.message, 'error');
                  }
                }}
              >
                <Download size={15} /> Download Official PDF
              </button>
            )}
          </div>
        </div>

        {/* TAB 1: MY STATUS & TASKS */}
        {tab === 'tasks' && (
          <div>
            {/* Status Cards */}
            <div className="stats-grid">
              <div className="stat-card">
                <div>
                  <div className="stat-label">Current Work Status</div>
                  <div
                    className="stat-value"
                    style={{
                      fontSize: 21,
                      color: activeSession ? '#059669' : '#475569',
                    }}
                  >
                    {activeSession ? 'Working Now' : 'Not Working'}
                  </div>
                  <div className="stat-sub">
                    {activeSession
                      ? `Started at ${formatTime(activeSession.startTime)}`
                      : 'Click Start Work below to begin'}
                  </div>
                </div>
                <div
                  className="stat-icon"
                  style={{
                    background: activeSession ? '#d1fae5' : '#f1f5f9',
                    color: activeSession ? '#059669' : '#64748b',
                  }}
                >
                  <Clock size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div className="stat-label">Payable Days ({getMonthName(month)})</div>
                  <div className="stat-value">
                    {salarySlip?.breakdown?.totalPayableDays ?? 0}
                    <span style={{ fontSize: 14, color: '#64748b', fontWeight: 500 }}>
                      {' '}
                      / {salarySlip?.daysInMonth || 30}
                    </span>
                  </div>
                  <div className="stat-sub">
                    P: {salarySlip?.breakdown?.presentDays || 0} • WFH:{' '}
                    {salarySlip?.breakdown?.wfhDays || 0} • Abs:{' '}
                    {salarySlip?.breakdown?.effectiveAbsentDays || 0}
                  </div>
                </div>
                <div className="stat-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
                  <CalendarCheck2 size={20} />
                </div>
              </div>

              <div className="stat-card">
                <div>
                  <div className="stat-label">Net Salary ({getMonthName(month)})</div>
                  <div className="stat-value" style={{ color: '#059669' }}>
                    {formatINR(Math.round(salarySlip?.netPayable || 0))}
                  </div>
                  <div className="stat-sub">
                    Status: <strong>{salarySlip?.paymentStatus || 'Pending'}</strong>
                  </div>
                </div>
                <div className="stat-icon" style={{ background: '#d1fae5', color: '#059669' }}>
                  <CheckCircle2 size={20} />
                </div>
              </div>
            </div>

            {/* Start Work / End Work Action Box */}
            <div className="card">
              <div className="card-header">
                <h3>
                  {activeSession
                    ? 'Active Work Session — End Work & Submit Summary'
                    : 'Start Today’s Work'}
                </h3>
                {activeSession && (
                  <span className="badge badge-success">
                    Started at {formatTime(activeSession.startTime)}
                  </span>
                )}
              </div>
              <div className="card-body">
                {!activeSession ? (
                  <form onSubmit={handleStartWork}>
                    <div className="form-group">
                      <label>What tasks are you starting today? *</label>
                      <textarea
                        className="input textarea"
                        rows={3}
                        required
                        placeholder="e.g. Client dashboard UI update, API integration, bug fixes..."
                        value={startNote}
                        onChange={(e) => setStartNote(e.target.value)}
                      />
                    </div>
                    <div style={{ marginTop: 12 }}>
                      <button type="submit" className="btn btn-success" disabled={submitting}>
                        <Play size={15} /> {submitting ? 'Starting...' : 'Start Work'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleEndWork}>
                    <div className="active-plan-box">
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#4f46e5', textTransform: 'uppercase' }}>
                        Started Plan ({formatTime(activeSession.startTime)})
                      </div>
                      <p style={{ marginTop: 4, fontSize: 13.5, color: '#0f172a' }}>
                        {activeSession.startNote}
                      </p>
                    </div>
                    <div className="form-group" style={{ marginTop: 14 }}>
                      <label>What tasks did you complete before ending work? *</label>
                      <textarea
                        className="input textarea"
                        rows={3}
                        required
                        placeholder="e.g. Completed client dashboard UI, fixed login issue, pushed updates..."
                        value={endNote}
                        onChange={(e) => setEndNote(e.target.value)}
                      />
                    </div>
                    <div style={{ marginTop: 12 }}>
                      <button
                        type="submit"
                        className="btn"
                        style={{ background: '#dc2626', color: '#fff' }}
                        disabled={submitting}
                      >
                        <Square size={14} /> {submitting ? 'Ending...' : 'End Work'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>

            {/* Day-Wise Task History */}
            <div className="card">
              <div className="card-header">
                <h3>My Day-Wise Work Log ({getMonthName(month)} {year})</h3>
                <span style={{ fontSize: 12.5, color: '#64748b' }}>
                  {tasks.length} session(s)
                </span>
              </div>
              <div className="card-body">
                {sortedDates.length === 0 ? (
                  <div className="empty-state" style={{ padding: '28px 10px' }}>
                    No work logs for this month yet. Click "Start Work" above to log your daily
                    tasks.
                  </div>
                ) : (
                  <div className="day-log-list">
                    {sortedDates.map((dateKey) => (
                      <div key={dateKey} className="day-log-group">
                        <div className="day-log-date">{formatDate(dateKey)}</div>
                        {tasksByDate[dateKey].map((log) => (
                          <div key={log._id} className="worklog-item">
                            <div className="worklog-item-top">
                              <div className="worklog-times">
                                <span>
                                  <strong>Start:</strong> {formatTime(log.startTime)}
                                </span>
                                <span>
                                  <strong>End:</strong> {formatTime(log.endTime)}
                                </span>
                                {log.durationMinutes > 0 && (
                                  <span className="badge badge-info">
                                    {formatDuration(log.durationMinutes)}
                                  </span>
                                )}
                              </div>
                              <span
                                className={`badge ${
                                  log.status === 'Working' ? 'badge-success' : 'badge-info'
                                }`}
                              >
                                {log.status}
                              </span>
                            </div>
                            <div className="worklog-notes-grid">
                              <div>
                                <div className="wl-label">Started With</div>
                                <div className="wl-text">{log.startNote}</div>
                              </div>
                              <div>
                                <div className="wl-label">Completed &amp; Ended With</div>
                                <div className="wl-text">
                                  {log.endNote || (
                                    <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>
                                      In progress...
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MY ATTENDANCE */}
        {tab === 'attendance' && attendance && (
          <div>
            {salarySlip && (
              <div className="ps-att-strip" style={{ marginBottom: 18 }}>
                <div className="ps-att-box">
                  <span>Month Days</span>
                  <strong>{salarySlip.daysInMonth}</strong>
                </div>
                <div className="ps-att-box">
                  <span>Present</span>
                  <strong>{salarySlip.breakdown.presentDays}</strong>
                </div>
                <div className="ps-att-box">
                  <span>WFH</span>
                  <strong>{salarySlip.breakdown.wfhDays || 0}</strong>
                </div>
                <div className="ps-att-box">
                  <span>Sundays</span>
                  <strong>{salarySlip.breakdown.paidSundays}</strong>
                </div>
                <div className="ps-att-box">
                  <span>Holidays</span>
                  <strong>{salarySlip.breakdown.paidHolidays}</strong>
                </div>
                <div className="ps-att-box">
                  <span>CL</span>
                  <strong>{salarySlip.breakdown.clDays}</strong>
                </div>
                <div className="ps-att-box">
                  <span>Half Day</span>
                  <strong>{salarySlip.breakdown.halfDayPresentEquivalent}</strong>
                </div>
                <div className="ps-att-box danger">
                  <span>Absent</span>
                  <strong>{salarySlip.breakdown.effectiveAbsentDays}</strong>
                </div>
                <div className="ps-att-box highlight">
                  <span>Payable</span>
                  <strong>{salarySlip.breakdown.totalPayableDays}</strong>
                </div>
              </div>
            )}

            <div className="card">
              <div className="card-header">
                <h3>
                  Attendance Calendar — {getMonthName(month)} {year}
                </h3>
                {sandwichedSet.size > 0 && (
                  <span className="badge badge-danger" style={{ gap: 4 }}>
                    <AlertTriangle size={12} /> {sandwichedSet.size} Sandwiched Day(s)
                  </span>
                )}
              </div>
              <div className="card-body">
                <div className="emp-cal-grid">
                  {Array.from({ length: attendance.daysInMonth }, (_, i) => i + 1).map((d) => {
                    const wd = new Date(year, month - 1, d).getDay();
                    const status = attendance.records[String(d)] || '';
                    const isSandwiched = sandwichedSet.has(d);
                    return (
                      <div
                        key={d}
                        className={`emp-cal-cell ${status ? `status-${status}` : ''} ${
                          isSandwiched ? 'status-sandwiched' : ''
                        }`}
                      >
                        <div className="emp-cal-top">
                          <span>{d}</span>
                          <span>{WEEKDAYS[wd]}</span>
                        </div>
                        <div className="emp-cal-status">{status || '—'}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: MY SALARY SLIP */}
        {tab === 'salary' && (
          <div className="card" style={{ maxWidth: 820, margin: '0 auto' }}>
            {salarySlip ? (
              <PayslipDocument
                slip={salarySlip}
                month={month}
                year={year}
                hrContact={salarySlip.hrContact}
              />
            ) : (
              <div className="empty-state">Loading salary slip...</div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
