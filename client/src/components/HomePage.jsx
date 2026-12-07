import React from 'react';
import { ShieldCheck, UserCheck, ArrowRight } from 'lucide-react';

export default function HomePage({ onGoEmployee, onGoAdmin }) {
  return (
    <div className="home-page">
      <div className="home-card">
        <div className="home-header">
          <img src="/techneest-logo.png" alt="Techneest" className="home-logo" />
          <h1>Techneest Employee Management</h1>
          <p>Select your portal below to sign in and continue</p>
        </div>

        <div className="home-options">
          <button type="button" className="portal-option-card employee" onClick={onGoEmployee}>
            <div className="portal-option-icon employee">
              <UserCheck size={26} />
            </div>
            <div className="portal-option-body">
              <h2>Login as Employee</h2>
              <p>Track daily tasks, view attendance &amp; download your official salary slip</p>
            </div>
            <span className="portal-option-cta">
              Continue <ArrowRight size={15} />
            </span>
          </button>

          <button type="button" className="portal-option-card admin" onClick={onGoAdmin}>
            <div className="portal-option-icon admin">
              <ShieldCheck size={26} />
            </div>
            <div className="portal-option-body">
              <h2>Login as Admin</h2>
              <p>Manage employees, attendance sheets, payroll calculations &amp; work logs</p>
            </div>
            <span className="portal-option-cta">
              Continue <ArrowRight size={15} />
            </span>
          </button>
        </div>

        <div className="home-footer">© {new Date().getFullYear()} Techneest • Payroll &amp; HR Suite</div>
      </div>
    </div>
  );
}
