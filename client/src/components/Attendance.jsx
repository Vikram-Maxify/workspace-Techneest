import React, { useEffect, useState, useCallback, useRef } from 'react';
import { CalendarCheck, Sparkles, CheckCheck, AlertTriangle, Lock, CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '../api';
import {
  MONTHS,
  ATTENDANCE_STATUSES,
  STATUS_CYCLE,
  detectSandwichedDays,
} from '../utils/constants';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getClientMaxAllowedDay(year, month, daysInMonth) {
  const now = new Date();
  const todayY = now.getFullYear();
  const todayM = now.getMonth() + 1;
  const todayD = now.getDate();
  if (year > todayY || (year === todayY && month > todayM)) return 0;
  if (year === todayY && month === todayM) return Math.min(todayD, daysInMonth);
  return daysInMonth;
}

export default function Attendance({ year, month, setYear, setMonth, notify }) {
  const [data, setData] = useState({ daysInMonth: 30, maxAllowedDay: 30, sundays: [], rows: [] });
  const [recordsByEmp, setRecordsByEmp] = useState({});
  const [activeBrush, setActiveBrush] = useState('CYCLE');
  const [viewRange, setViewRange] = useState('ALL'); // Default: ALL dates of the month
  const [holidayDay, setHolidayDay] = useState('');
  const [loading, setLoading] = useState(false);
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving' | 'error'

  const saveTimersRef = useRef({});
  const pendingCountRef = useRef(0);

  const loadAttendance = useCallback(async () => {
    // Clear pending debounce timers when switching month/year
    Object.values(saveTimersRef.current).forEach(clearTimeout);
    saveTimersRef.current = {};

    setLoading(true);
    try {
      const res = await api.getAttendance(year, month);
      setData(res);
      const map = {};
      for (const row of res.rows) {
        map[row.employee._id] = { ...(row.records || {}) };
      }
      setRecordsByEmp(map);
      setSaveState('saved');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [year, month, notify]);

  useEffect(() => {
    loadAttendance();
    return () => {
      Object.values(saveTimersRef.current).forEach(clearTimeout);
    };
  }, [loadAttendance]);

  const scheduleAutoSave = useCallback(
    (empId, nextRecords) => {
      if (saveTimersRef.current[empId]) {
        clearTimeout(saveTimersRef.current[empId]);
      }
      setSaveState('saving');

      saveTimersRef.current[empId] = setTimeout(async () => {
        delete saveTimersRef.current[empId];
        pendingCountRef.current += 1;
        try {
          await api.saveEmployeeAttendance(empId, year, month, nextRecords);
        } catch (err) {
          setSaveState('error');
          notify(`Auto-save failed: ${err.message}`, 'error');
        } finally {
          pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);
          if (pendingCountRef.current === 0 && Object.keys(saveTimersRef.current).length === 0) {
            setSaveState((prev) => (prev === 'error' ? 'error' : 'saved'));
          }
        }
      }, 250);
    },
    [year, month, notify]
  );

  const allDays = Array.from({ length: data.daysInMonth }, (_, i) => i + 1);
  const days =
    viewRange === 'HALF1'
      ? allDays.filter((d) => d <= 15)
      : viewRange === 'HALF2'
      ? allDays.filter((d) => d >= 16)
      : allDays;

  const maxAllowedDay =
    data.maxAllowedDay !== undefined
      ? data.maxAllowedDay
      : getClientMaxAllowedDay(year, month, data.daysInMonth);
  const isEntireMonthFuture = maxAllowedDay === 0;
  const hasLockedFutureDays = maxAllowedDay < data.daysInMonth;
  const years = Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 2 + i);

  function handleCellClick(empId, day) {
    if (day > maxAllowedDay) {
      notify('Cannot mark attendance for future dates', 'error');
      return;
    }
    setRecordsByEmp((prev) => {
      const empRecs = { ...(prev[empId] || {}) };
      const key = String(day);
      if (activeBrush === 'CYCLE') {
        const current = empRecs[key] || '';
        const nextIdx = (STATUS_CYCLE.indexOf(current) + 1) % STATUS_CYCLE.length;
        const nextVal = STATUS_CYCLE[nextIdx];
        if (nextVal) empRecs[key] = nextVal;
        else delete empRecs[key];
      } else if (activeBrush === '') {
        delete empRecs[key];
      } else {
        empRecs[key] = activeBrush;
      }
      scheduleAutoSave(empId, empRecs);
      return { ...prev, [empId]: empRecs };
    });
  }

  function fillEmployeePresent(empId) {
    if (maxAllowedDay === 0) {
      notify('Cannot mark attendance for a future month', 'error');
      return;
    }
    const sundaySet = new Set(data.sundays || []);
    setRecordsByEmp((prev) => {
      const empRecs = { ...(prev[empId] || {}) };
      for (let d = 1; d <= maxAllowedDay; d++) {
        const key = String(d);
        if (!empRecs[key]) {
          empRecs[key] = sundaySet.has(d) ? 'S' : 'P';
        }
      }
      scheduleAutoSave(empId, empRecs);
      return { ...prev, [empId]: empRecs };
    });
  }

  async function handleAutofillSundays() {
    if (isEntireMonthFuture) {
      notify('Cannot auto-fill Sundays for a future month', 'error');
      return;
    }
    try {
      const res = await api.autofillSundays(year, month);
      notify(res.message, 'success');
      loadAttendance();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleMarkHoliday() {
    const dayNum = Number(holidayDay);
    if (!dayNum || dayNum < 1 || dayNum > data.daysInMonth) {
      notify(`Enter a valid day between 1 and ${data.daysInMonth}`, 'error');
      return;
    }
    if (dayNum > maxAllowedDay) {
      notify('Cannot mark a holiday for a future date', 'error');
      return;
    }
    try {
      const res = await api.markHolidayForAll(year, month, dayNum);
      notify(res.message, 'success');
      setHolidayDay('');
      loadAttendance();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h2>Monthly Attendance</h2>
          <p>
            {isEntireMonthFuture
              ? 'Future month locked — attendance cannot be marked beyond the current date'
              : hasLockedFutureDays
              ? `Fillable up to today (Day ${maxAllowedDay} of ${data.daysInMonth}) • Auto-save enabled`
              : `Manage daily attendance up to day ${data.daysInMonth} • Auto-save enabled`}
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
            onClick={handleAutofillSundays}
            disabled={isEntireMonthFuture}
          >
            <Sparkles size={15} /> Auto-Fill Sundays
          </button>
          <span
            className={`badge ${
              saveState === 'saving'
                ? 'badge-info'
                : saveState === 'error'
                ? 'badge-danger'
                : 'badge-success'
            }`}
            style={{ padding: '7px 12px', gap: 5, fontSize: 12.5 }}
          >
            {saveState === 'saving' ? (
              <>
                <Loader2 size={14} className="spin" /> Saving...
              </>
            ) : saveState === 'error' ? (
              'Save Error'
            ) : (
              <>
                <CheckCircle2 size={14} /> Auto-Saved
              </>
            )}
          </span>
        </div>
      </div>

      {/* Quick Brush & Holiday Bar */}
      <div className="card">
        <div
          className="card-body"
          style={{
            padding: '14px 18px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 14,
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#475569' }}>Click Mode:</span>
            <button
              className={`btn ${activeBrush === 'CYCLE' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => setActiveBrush('CYCLE')}
            >
              Cycle Status
            </button>
            {ATTENDANCE_STATUSES.map((st) => (
              <button
                key={st.code}
                className={`att-cell-btn status-${st.code}`}
                style={{
                  width: 'auto',
                  padding: '0 10px',
                  outline: activeBrush === st.code ? '2px solid #0f172a' : 'none',
                }}
                onClick={() => setActiveBrush(st.code)}
                title={`${st.label} (${st.pay})`}
              >
                {st.code} · {st.label}
              </button>
            ))}
            <button
              className={`btn ${activeBrush === '' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => setActiveBrush('')}
            >
              Clear
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
              <button
                type="button"
                className={`btn ${viewRange === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ borderRadius: 0, border: 'none', padding: '5px 10px', fontSize: 12 }}
                onClick={() => setViewRange('ALL')}
              >
                All
              </button>
              <button
                type="button"
                className={`btn ${viewRange === 'HALF1' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ borderRadius: 0, border: 'none', padding: '5px 10px', fontSize: 12 }}
                onClick={() => setViewRange('HALF1')}
              >
                1–15
              </button>
              <button
                type="button"
                className={`btn ${viewRange === 'HALF2' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ borderRadius: 0, border: 'none', padding: '5px 10px', fontSize: 12 }}
                onClick={() => setViewRange('HALF2')}
              >
                16–{data.daysInMonth}
              </button>
            </div>
            <input
              className="input"
              type="number"
              min="1"
              max={maxAllowedDay || 1}
              disabled={isEntireMonthFuture}
              placeholder="Day #"
              style={{ width: 78, padding: '6px 8px' }}
              value={holidayDay}
              onChange={(e) => setHolidayDay(e.target.value)}
            />
            <button
              className="btn btn-secondary"
              style={{ padding: '6px 10px', fontSize: 12 }}
              onClick={handleMarkHoliday}
              disabled={isEntireMonthFuture}
            >
              <CalendarCheck size={14} /> Holiday (All)
            </button>
          </div>
        </div>
      </div>

      {/* Attendance Grid */}
      <div className="card">
        <div className="table-wrap">
          {loading ? (
            <div className="empty-state">Loading attendance sheet...</div>
          ) : data.rows.length === 0 ? (
            <div className="empty-state">
              No employees found. Add employees first from the Employees tab.
            </div>
          ) : (
            <table className="att-table">
              <thead>
                <tr>
                  <th className="sticky-col">Employee</th>
                  {days.map((d) => {
                    const wd = new Date(year, month - 1, d).getDay();
                    const isSun = wd === 0;
                    const isFuture = d > maxAllowedDay;
                    return (
                      <th key={d} className={isFuture ? 'att-th-future' : ''}>
                        <div className={`att-day-header ${isSun ? 'is-sunday' : ''}`}>
                          <span>{d}</span>
                          <span className="weekday">{WEEKDAYS[wd]}</span>
                        </div>
                      </th>
                    );
                  })}
                  <th style={{ minWidth: 90 }}>Quick Fill</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map(({ employee }) => {
                  const empRecs = recordsByEmp[employee._id] || {};
                  const sandwichedSet = detectSandwichedDays(empRecs, data.daysInMonth);
                  return (
                    <tr key={employee._id}>
                      <td className="sticky-col">
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{employee.name}</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          {employee.empId}
                          {sandwichedSet.size > 0 && (
                            <span
                              style={{
                                marginLeft: 6,
                                color: '#dc2626',
                                fontWeight: 600,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 2,
                              }}
                              title="Sandwich Rule triggered: Sunday/Holiday between two Absents will be counted as Absent"
                            >
                              <AlertTriangle size={11} /> {sandwichedSet.size} Sandwich
                            </span>
                          )}
                        </div>
                      </td>
                      {days.map((d) => {
                        const isFuture = d > maxAllowedDay;
                        const status = isFuture ? '' : empRecs[String(d)] || '';
                        const isSandwiched = !isFuture && sandwichedSet.has(d);
                        return (
                          <td key={d} className={isFuture ? 'att-td-future' : ''}>
                            <button
                              type="button"
                              disabled={isFuture}
                              className={`att-cell-btn ${status ? `status-${status}` : ''} ${
                                isSandwiched ? 'status-sandwiched' : ''
                              } ${isFuture ? 'att-cell-locked' : ''}`}
                              title={
                                isFuture
                                  ? `Day ${d}: Locked (Future date)`
                                  : isSandwiched
                                  ? `Day ${d}: ${status} (SANDWICHED between Absents -> Counted as Absent)`
                                  : `Day ${d}: ${status || 'Unmarked'}`
                              }
                              onClick={() => handleCellClick(employee._id, d)}
                            >
                              {isFuture ? '—' : status || '·'}
                            </button>
                          </td>
                        );
                      })}
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '4px 8px', fontSize: 11 }}
                          title="Fill unmarked days up to today as Present (and Sundays as S)"
                          disabled={isEntireMonthFuture}
                          onClick={() => fillEmployeePresent(employee._id)}
                        >
                          <CheckCheck size={13} /> Fill P/S
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div
        className="rule-box"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div>
          <strong>Sandwich Rule Highlight:</strong> A red border around any{' '}
          <span className="legend-pill status-S" style={{ padding: '1px 6px' }}>S</span> (Sunday) or{' '}
          <span className="legend-pill status-H" style={{ padding: '1px 6px' }}>H</span> (Holiday)
          means the employee is marked <strong>Absent (A)</strong> on both the day before and the
          day after — so it is counted as <strong>Absent</strong> in Salary.
        </div>
        {hasLockedFutureDays && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
              color: '#64748b',
              fontWeight: 600,
            }}
          >
            <Lock size={13} /> Future dates after today are locked
          </div>
        )}
      </div>
    </div>
  );
}
