import React, { useEffect, useState } from 'react';
import { ShieldCheck, ShieldX } from 'lucide-react';
import { verifySlipApi } from '../api';
import { formatINR, getMonthName } from '../utils/constants';

export default function VerifySlip() {
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code') || '';
    if (!code) {
      setResult({ valid: false, message: 'No verification code provided.' });
      setLoading(false);
      return;
    }

    verifySlipApi
      .verify(code)
      .then((res) => setResult(res))
      .catch((err) => setResult({ valid: false, message: err.message }))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="login-page">
      <div className="login-card" style={{ maxWidth: 480 }}>
        <div className="login-brand">
          <img src="/techneest-logo.png" alt="Techneest" className="login-logo" />
          <h1>Techneest Payslip Verification</h1>
          <p>Official Server-Side Authenticity Check</p>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>
            Verifying digital signature...
          </div>
        ) : result?.valid ? (
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                background: '#d1fae5',
                color: '#065f46',
                border: '1px solid #6ee7b7',
                borderRadius: 10,
                padding: '12px 14px',
                fontWeight: 700,
                fontSize: 13.5,
                marginBottom: 16,
              }}
            >
              <ShieldCheck size={20} />
              <span>Authentic Official Techneest Payslip</span>
            </div>

            <div className="ps-info-card">
              <div className="ps-card-body">
                <div className="ps-kv-row">
                  <span className="ps-k">Verification ID</span>
                  <span className="ps-colon">:</span>
                  <strong className="ps-v">{result.verifiedData.displayId}</strong>
                </div>
                <div className="ps-kv-row">
                  <span className="ps-k">Employee Name</span>
                  <span className="ps-colon">:</span>
                  <strong className="ps-v">{result.verifiedData.employeeName}</strong>
                </div>
                <div className="ps-kv-row">
                  <span className="ps-k">Employee ID</span>
                  <span className="ps-colon">:</span>
                  <strong className="ps-v">{result.verifiedData.empId}</strong>
                </div>
                <div className="ps-kv-row">
                  <span className="ps-k">Designation</span>
                  <span className="ps-colon">:</span>
                  <strong className="ps-v">{result.verifiedData.designation}</strong>
                </div>
                <div className="ps-kv-row">
                  <span className="ps-k">Pay Period</span>
                  <span className="ps-colon">:</span>
                  <strong className="ps-v">
                    {getMonthName(result.verifiedData.month)} {result.verifiedData.year}
                  </strong>
                </div>
                <div className="ps-kv-row">
                  <span className="ps-k">Payable Days</span>
                  <span className="ps-colon">:</span>
                  <strong className="ps-v">
                    {result.verifiedData.totalPayableDays} / {result.verifiedData.daysInMonth}
                  </strong>
                </div>
                <div className="ps-kv-row">
                  <span className="ps-k">Net Payable Salary</span>
                  <span className="ps-colon">:</span>
                  <strong className="ps-v" style={{ color: '#059669', fontSize: 15 }}>
                    {formatINR(result.verifiedData.netPayable)}
                  </strong>
                </div>
                <div className="ps-kv-row">
                  <span className="ps-k">Payment Status</span>
                  <span className="ps-colon">:</span>
                  <strong className="ps-v">{result.verifiedData.paymentStatus}</strong>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              background: '#fee2e2',
              color: '#991b1b',
              border: '1px solid #fca5a5',
              borderRadius: 10,
              padding: '14px',
              fontSize: 13.5,
            }}
          >
            <ShieldX size={22} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>Verification Failed</strong>
              <div style={{ marginTop: 4, fontWeight: 400 }}>
                {result?.message || 'This payslip could not be verified.'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
