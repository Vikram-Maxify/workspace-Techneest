import React, { useState } from 'react';
import { Phone, Lock, LogIn } from 'lucide-react';
import { employeeApi, setEmployeeToken } from '../api';

export default function EmployeeLogin({ onSuccess }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await employeeApi.login(phone, password);
      setEmployeeToken(res.token);
      onSuccess(res.employee);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <img src="/techneest-logo.png" alt="Techneest" className="login-logo" />
          <h1>Techneest Employee Portal</h1>
          <p>Sign in with your registered Phone Number &amp; Password</p>
        </div>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label>Phone Number</label>
            <div className="input-icon-wrap">
              <Phone size={15} />
              <input
                className="input"
                type="tel"
                required
                placeholder="Enter registered phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Password</label>
            <div className="input-icon-wrap">
              <Lock size={15} />
              <input
                className="input"
                type="password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary login-submit" disabled={loading}>
            <LogIn size={16} /> {loading ? 'Signing in...' : 'Login to Employee Portal'}
          </button>
        </form>
      </div>
    </div>
  );
}
