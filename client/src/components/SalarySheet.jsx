import React, { useEffect, useState, useCallback } from 'react';
import { Download, FileText, X, IndianRupee, Users, AlertCircle, Settings } from 'lucide-react';
import { api, adminAuthApi } from '../api';
import { MONTHS, formatINR, getMonthName } from '../utils/constants';
import PayslipDocument from './PayslipDocument.jsx';

function formatNumberIN(num, maxDecimals = 0) {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: maxDecimals,
    minimumFractionDigits: 0,
  }).format(Number(num || 0));
}

export default function SalarySheet({ year, month, setYear, setMonth, notify }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedSlip, setSelectedSlip] = useState(null);
  const [advanceDrafts, setAdvanceDrafts] = useState({});
  const [clDrafts, setClDrafts] = useState({});
  const [hrModalOpen, setHrModalOpen] = useState(false);
  const [hrForm, setHrForm] = useState({ hrEmail: '', hrPhone: '' });
  const [savingHr, setSavingHr] = useState(false);

  const loadSalary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSalaryReport(year, month);
      setReport(res);
      if (res.hrContact) {
        setHrForm({
          hrEmail: res.hrContact.hrEmail || '',
          hrPhone: res.hrContact.hrPhone || '',
        });
      }
      const drafts = {};
      const cls = {};
      for (const item of res.payroll || []) {
        drafts[item.employee._id] = item.advance ? String(item.advance) : '';
        cls[item.employee._id] = String(item.breakdown.clDays ?? 0);
      }
      setAdvanceDrafts(drafts);
      setClDrafts(cls);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [year, month, notify]);

  useEffect(() => {
    loadSalary();
  }, [loadSalary]);

  const years = Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 2 + i);

  async function handleStatusChange(empId, paymentStatus) {
    try {
      await api.updateSalaryMeta(empId, year, month, { paymentStatus });
      setReport((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          payroll: prev.payroll.map((item) =>
            item.employee._id === empId ? { ...item, paymentStatus } : item
          ),
        };
      });
      notify(`Status updated to ${paymentStatus}`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleAdvanceSave(empId) {
    const raw = advanceDrafts[empId];
    const advNum = Number(raw || 0);
    if (Number.isNaN(advNum) || advNum < 0) {
      notify('Enter a valid advance amount', 'error');
      return;
    }
    try {
      await api.updateSalaryMeta(empId, year, month, { advance: advNum });
      loadSalary();
      notify('Advance saved', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleClSave(empId) {
    const raw = clDrafts[empId];
    const clNum = Number(raw === '' ? 0 : raw);
    if (Number.isNaN(clNum) || clNum < 0) {
      notify('Enter a valid CL count', 'error');
      return;
    }
    try {
      await api.updateSalaryMeta(empId, year, month, { clOverride: clNum });
      loadSalary();
      notify('CL updated', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleSaveHrContact(e) {
    e.preventDefault();
    setSavingHr(true);
    try {
      await adminAuthApi.saveHrContact(hrForm.hrEmail, hrForm.hrPhone);
      setHrModalOpen(false);
      notify('HR contact details updated for salary slips', 'success');
      loadSalary();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingHr(false);
    }
  }

  function exportCSV() {
    if (!report || !report.payroll.length) return;
    const headers = [
      'Emp ID',
      'Name',
      'Absent Day',
      'Present Day',
      'WFH',
      'Sunday',
      'Holiday',
      'Leave (CL)',
      'Half Day (day)',
      'Total Day',
      'Salary',
      'Day Salary',
      'Total Salary',
      'Status',
      'Advance',
      'Net Payable',
      'Bank Name',
      'Account Number',
      'IFSC',
    ];

    const rows = report.payroll.map((item) => {
      const b = item.breakdown;
      const acc = item.employee.accountDetails || {};
      return [
        item.employee.empId,
        `"${item.employee.name}"`,
        b.effectiveAbsentDays,
        b.presentDays,
        b.wfhDays || 0,
        b.paidSundays,
        b.paidHolidays,
        b.clDays,
        b.halfDayPresentEquivalent,
        b.totalPayableDays,
        item.monthlySalary,
        item.perDaySalary,
        Math.round(item.calculatedSalary),
        item.paymentStatus,
        item.advance,
        Math.round(item.netPayable),
        `"${acc.bankName || ''}"`,
        `"${acc.accountNumber || ''}"`,
        `"${acc.ifscCode || ''}"`,
      ].join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `techneest-salary-${year}-${String(month).padStart(2, '0')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="page-header no-print">
        <div className="page-title">
          <h2>Salary & Payroll Sheet</h2>
          <p>
            Compact Payroll Sheet — {getMonthName(month)} {year} ({report?.daysInMonth || 30} days)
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
          <button
            className="btn btn-secondary"
            onClick={() => setHrModalOpen(true)}
            title="Set HR Email & Phone shown on Salary Slips"
          >
            <Settings size={15} /> HR Contact
          </button>
          <button
            className="btn btn-secondary"
            onClick={exportCSV}
            disabled={!report || report.payroll.length === 0}
          >
            <Download size={15} /> Export CSV
          </button>
        </div>
      </div>

      {report && (
        <div className="stats-grid no-print">
          <div className="stat-card">
            <div>
              <div className="stat-label">Total Base Payroll</div>
              <div className="stat-value">{formatINR(report.totals.totalBaseSalary)}</div>
              <div className="stat-sub">{report.employeeCount} employees</div>
            </div>
            <div className="stat-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
              <Users size={20} />
            </div>
          </div>

          <div className="stat-card">
            <div>
              <div className="stat-label">Total Calculated Salary</div>
              <div className="stat-value" style={{ color: '#059669' }}>
                {formatINR(Math.round(report.totals.totalPayableSalary))}
              </div>
              <div className="stat-sub">
                Advance: {formatINR(report.totals.totalAdvance)} • Net:{' '}
                <strong>{formatINR(Math.round(report.totals.totalNetPayable))}</strong>
              </div>
            </div>
            <div className="stat-icon" style={{ background: '#d1fae5', color: '#059669' }}>
              <IndianRupee size={20} />
            </div>
          </div>

          <div className="stat-card">
            <div>
              <div className="stat-label">Total Deductions</div>
              <div className="stat-value" style={{ color: '#dc2626' }}>
                {formatINR(report.totals.totalDeductions)}
              </div>
              <div className="stat-sub">
                {report.totals.totalSandwichedDays} Sandwich Sun/Hol deducted
              </div>
            </div>
            <div className="stat-icon" style={{ background: '#fee2e2', color: '#dc2626' }}>
              <AlertCircle size={20} />
            </div>
          </div>
        </div>
      )}

      {/* Compact Excel-Style No-Scroll Salary Sheet */}
      <div className="card no-print">
        {loading ? (
          <div className="empty-state">Calculating payroll...</div>
        ) : !report || report.payroll.length === 0 ? (
          <div className="empty-state">No employees found to calculate salary.</div>
        ) : (
          <div className="salary-sheet-wrap">
            <table className="salary-sheet-table">
              <thead>
                <tr className="sheet-banner-row">
                  <th colSpan={8} className="sheet-group-days">
                    Attendance ({report.daysInMonth} Days)
                  </th>
                  <th colSpan={7} className="sheet-group-month">
                    {getMonthName(month)} {year}
                  </th>
                </tr>
                <tr className="sheet-col-row">
                  <th className="col-day-head" title="Absent Days (including Sandwiched)">Abs</th>
                  <th className="col-day-head" title="Present Days">Pres</th>
                  <th className="col-day-head" title="Work From Home Days">WFH</th>
                  <th className="col-day-head" title="Paid Sundays">Sun</th>
                  <th className="col-day-head" title="Paid Holidays">Hol</th>
                  <th className="col-day-head" title="Casual Leave">CL</th>
                  <th className="col-day-head" title="Half Day Equivalent (2 HD = 1 Day)">HD</th>
                  <th className="col-day-head" title="Total Payable Days">T.Day</th>
                  <th className="col-pay-head col-name">Name</th>
                  <th className="col-pay-head num">Salary</th>
                  <th className="col-pay-head num">Day Sal</th>
                  <th className="col-pay-head num">Total Sal</th>
                  <th className="col-pay-head">Status</th>
                  <th className="col-pay-head num">Adv</th>
                  <th className="col-pay-head">Slip</th>
                </tr>
              </thead>
              <tbody>
                {report.payroll.map((item) => {
                  const b = item.breakdown;
                  const sandwichTotal = b.sandwichedSundays + b.sandwichedHolidays;
                  return (
                    <tr key={item.employee._id}>
                      <td
                        className="num"
                        style={{ color: b.effectiveAbsentDays > 0 ? '#dc2626' : '#64748b', fontWeight: b.effectiveAbsentDays > 0 ? 600 : 400 }}
                        title={
                          sandwichTotal > 0
                            ? `${b.absentDays} Absent + ${sandwichTotal} Sandwiched Sun/Hol`
                            : `${b.absentDays} Absent`
                        }
                      >
                        {b.effectiveAbsentDays}
                        {sandwichTotal > 0 && <span className="sandwich-dot">*</span>}
                      </td>
                      <td className="num">{b.presentDays}</td>
                      <td className="num">{b.wfhDays || 0}</td>
                      <td className="num">{b.paidSundays}</td>
                      <td className="num">{b.paidHolidays}</td>
                      <td className="num">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          className="cl-input"
                          title="Monthly CL (default 1 added automatically; edit to change)"
                          value={clDrafts[item.employee._id] ?? String(b.clDays)}
                          onChange={(e) =>
                            setClDrafts((prev) => ({
                              ...prev,
                              [item.employee._id]: e.target.value,
                            }))
                          }
                          onBlur={() => handleClSave(item.employee._id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.target.blur();
                          }}
                        />
                      </td>
                      <td className="num">{b.halfDayPresentEquivalent}</td>
                      <td className="num strong-cell">{b.totalPayableDays}</td>
                      <td className="col-name">
                        <div className="emp-name-cell">{item.employee.name}</div>
                        <div className="emp-id-sub">{item.employee.empId}</div>
                      </td>
                      <td className="num">{formatNumberIN(item.monthlySalary)}</td>
                      <td className="num muted-num">{formatNumberIN(item.perDaySalary, 2)}</td>
                      <td className="num total-sal-cell">
                        {formatNumberIN(Math.round(item.calculatedSalary))}
                      </td>
                      <td>
                        <select
                          className={`status-pill-select ${
                            item.paymentStatus === 'Paid' ? 'is-paid' : 'is-pending'
                          }`}
                          value={item.paymentStatus}
                          onChange={(e) => handleStatusChange(item.employee._id, e.target.value)}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Paid">Paid</option>
                        </select>
                      </td>
                      <td className="num">
                        <input
                          type="number"
                          min="0"
                          className="advance-input"
                          placeholder="0"
                          value={advanceDrafts[item.employee._id] ?? ''}
                          onChange={(e) =>
                            setAdvanceDrafts((prev) => ({
                              ...prev,
                              [item.employee._id]: e.target.value,
                            }))
                          }
                          onBlur={() => handleAdvanceSave(item.employee._id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.target.blur();
                            }
                          }}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          className="btn-slip-mini"
                          title="View & Print Salary Slip"
                          onClick={() => setSelectedSlip(item)}
                        >
                          <FileText size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="sheet-total-row">
                  <td colSpan={8} className="sheet-total-note">
                    * Red asterisk = Sandwich Rule deduction (Sun/Hol between Absents)
                  </td>
                  <td colSpan={3} className="sheet-total-label">
                    Total
                  </td>
                  <td className="num sheet-total-amount">
                    {formatNumberIN(Math.round(report.totals.totalPayableSalary))}
                  </td>
                  <td className="sheet-total-net" colSpan={2}>
                    Adv: {formatNumberIN(report.totals.totalAdvance)}
                  </td>
                  <td className="sheet-total-net" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Professional Corporate Printable Salary Slip Modal */}
      {selectedSlip && (
        <div className="modal-backdrop" onClick={() => setSelectedSlip(null)}>
          <div className="modal payslip-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header no-print">
              <h3>Salary Slip Preview — {getMonthName(month)} {year}</h3>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  className="btn btn-primary"
                  style={{ padding: '7px 12px', fontSize: 12.5 }}
                  onClick={async () => {
                    try {
                      await api.downloadPayslipPdf(
                        selectedSlip.employee._id,
                        selectedSlip.employee.empId,
                        year,
                        month
                      );
                      notify('Official tamper-proof PDF downloaded!', 'success');
                    } catch (err) {
                      notify(err.message, 'error');
                    }
                  }}
                >
                  <Download size={14} /> Download Official PDF
                </button>
                <button className="btn btn-icon" onClick={() => setSelectedSlip(null)}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <PayslipDocument
              slip={selectedSlip}
              month={month}
              year={year}
              hrContact={report?.hrContact}
            />
          </div>
        </div>
      )}

      {/* HR Contact Settings Modal */}
      {hrModalOpen && (
        <div className="modal-backdrop" onClick={() => setHrModalOpen(false)}>
          <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Payslip HR Contact Details</h3>
              <button className="btn btn-icon" onClick={() => setHrModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveHrContact}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <p style={{ fontSize: 13, color: '#64748b' }}>
                  These details will appear on all employee salary slips and official PDF downloads.
                </p>
                <div className="form-group">
                  <label>HR Email Address</label>
                  <input
                    className="input"
                    type="email"
                    placeholder="e.g. hr@techneest.com"
                    value={hrForm.hrEmail}
                    onChange={(e) => setHrForm((p) => ({ ...p, hrEmail: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>HR Phone Number</label>
                  <input
                    className="input"
                    type="tel"
                    placeholder="e.g. +91 9876543210"
                    value={hrForm.hrPhone}
                    onChange={(e) => setHrForm((p) => ({ ...p, hrPhone: e.target.value }))}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setHrModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingHr}>
                  {savingHr ? 'Saving...' : 'Save HR Contact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
