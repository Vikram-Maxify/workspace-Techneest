import React, { useState } from 'react';
import { Lock, KeyRound, ShieldAlert, LogOut } from 'lucide-react';
import { employeeApi, setEmployeeToken } from '../api';

export default function EmployeeChangePassword({ employee, onChanged, onLogout }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (newPassword.trim().length < 4) {
      setError('New password must be at least 4 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and Confirm password do not match.');
      return;
    }
    if (newPassword.trim() === currentPassword.trim()) {
      setError('New password must be different from your current password.');
      return;
    }

    setSaving(true);
    try {
      const res = await employeeApi.changePassword(currentPassword, newPassword);
      onChanged(res.employee);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    setEmployeeToken('');
    onLogout();
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <img src="/techneest-logo.png" alt="Techneest" className="login-logo" />
          <h1>Change Your Password</h1>
          <p>
            Welcome, <strong>{employee?.name}</strong> ({employee?.empId})
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            background: '#fef3c7',
            border: '1px solid #fcd34d',
            color: '#92400e',
            borderRadius: 9,
            padding: '10px 12px',
            fontSize: 12.5,
            marginBottom: 16,
          }}
        >
          <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            First-time login security: Please set a new password before accessing your account and
            starting work.
          </span>
        </div>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label>Current Password</label>
            <div className="input-icon-wrap">
              <Lock size={15} />
              <input
                className="input"
                type="password"
                required
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label>New Password (Min 4 chars)</label>
            <div className="input-icon-wrap">
              <KeyRound size={15} />
              <input
                className="input"
                type="password"
                required
                minLength={4}
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Confirm New Password</label>
            <div className="input-icon-wrap">
              <KeyRound size={15} />
              <input
                className="input"
                type="password"
                required
                minLength={4}
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary login-submit" disabled={saving}>
            {saving ? 'Updating Password...' : 'Update Password & Continue'}
          </button>
        </form>

        <div className="login-footer">
          <button type="button" className="btn btn-secondary" onClick={handleLogout}>
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>
    </div>
  );
}
