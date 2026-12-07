import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, Clock, CheckCircle2, ClipboardList } from 'lucide-react';
import { api } from '../api';
import { MONTHS, formatDate, getMonthName } from '../utils/constants';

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

export default function AdminWorkLogs({ employees, year, month, setYear, setMonth, notify }) {
  const [selectedEmp, setSelectedEmp] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [data, setData] = useState({ activeCount: 0, completedCount: 0, total: 0, logs: [] });
  const [loading, setLoading] = useState(false);

  const years = Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 2 + i);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        employeeId: selectedEmp || undefined,
        status: statusFilter || undefined,
      };
      if (selectedDate) {
        params.date = selectedDate;
      } else {
        params.year = year;
        params.month = month;
      }
      const res = await api.getWorkLogs(params);
      setData(res);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedEmp, selectedDate, statusFilter, year, month, notify]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h2>Employee Work Logs &amp; Tasks</h2>
          <p>
            Track which employee started what task, when they started &amp; ended, and what they
            completed
          </p>
        </div>
        <div className="toolbar">
          <select
            className="select"
            value={selectedEmp}
            onChange={(e) => setSelectedEmp(e.target.value)}
          >
            <option value="">All Employees</option>
            {employees.map((e) => (
              <option key={e._id} value={e._id}>
                {e.name} ({e.empId})
              </option>
            ))}
          </select>
          <input
            type="date"
            className="input"
            title="Filter by specific date (leave empty for whole month)"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          {!selectedDate && (
            <>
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
            </>
          )}
          <select
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Status</option>
            <option value="Working">Working Now</option>
            <option value="Completed">Completed</option>
          </select>
          <button className="btn btn-secondary" onClick={loadLogs}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Currently Working</div>
            <div className="stat-value" style={{ color: '#059669' }}>
              {data.activeCount}
            </div>
            <div className="stat-sub">Active live sessions</div>
          </div>
          <div className="stat-icon" style={{ background: '#d1fae5', color: '#059669' }}>
            <Clock size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">Completed Work Sessions</div>
            <div className="stat-value">{data.completedCount}</div>
            <div className="stat-sub">
              {selectedDate ? formatDate(selectedDate) : `${getMonthName(month)} ${year}`}
            </div>
          </div>
          <div className="stat-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
            <CheckCircle2 size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-label">Total Logged Entries</div>
            <div className="stat-value">{data.total}</div>
            <div className="stat-sub">Filtered work records</div>
          </div>
          <div className="stat-icon" style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <ClipboardList size={20} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>
            Work Activity Feed{' '}
            {selectedDate ? `— ${formatDate(selectedDate)}` : `— ${getMonthName(month)} ${year}`}
          </h3>
          {selectedDate && (
            <button
              className="btn btn-secondary"
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => setSelectedDate('')}
            >
              Clear Date Filter
            </button>
          )}
        </div>
        <div className="card-body">
          {loading ? (
            <div className="empty-state">Loading work logs...</div>
          ) : data.logs.length === 0 ? (
            <div className="empty-state">
              No work logs found for the selected filter. Employees can log their daily work from{' '}
              <strong>/employee/login</strong>.
            </div>
          ) : (
            <div className="day-log-list">
              {data.logs.map((log) => (
                <div key={log._id} className="worklog-item">
                  <div className="worklog-item-top">
                    <div className="worklog-times">
                      <span style={{ fontWeight: 700, color: '#0f172a', fontSize: 13.5 }}>
                        {log.employee?.name || 'Employee'}
                      </span>
                      <span className="badge badge-info">{log.employee?.empId || '—'}</span>
                      <span style={{ color: '#475569' }}>{formatDate(log.date)}</span>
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
                      {log.status === 'Working' ? '● Working Now' : 'Completed'}
                    </span>
                  </div>
                  <div className="worklog-notes-grid">
                    <div>
                      <div className="wl-label">Started Work With</div>
                      <div className="wl-text">{log.startNote}</div>
                    </div>
                    <div>
                      <div className="wl-label">Completed &amp; Ended With</div>
                      <div className="wl-text">
                        {log.endNote || (
                          <span style={{ color: '#059669', fontStyle: 'italic' }}>
                            Currently working...
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
