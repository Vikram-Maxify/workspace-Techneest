const API_BASE = '/api';
const ADMIN_TOKEN_KEY = 'techneest_admin_token';
const EMP_TOKEN_KEY = 'techneest_emp_token';

async function request(url, options = {}) {
  const { headers = {}, ...restOptions } = options;
  const res = await fetch(`${API_BASE}${url}`, {
    ...restOptions,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function getAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
}

export function setAdminToken(token) {
  if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
}

export function getEmployeeToken() {
  return localStorage.getItem(EMP_TOKEN_KEY) || '';
}

export function setEmployeeToken(token) {
  if (token) localStorage.setItem(EMP_TOKEN_KEY, token);
  else localStorage.removeItem(EMP_TOKEN_KEY);
}

function adminRequest(url, options = {}) {
  const token = getAdminToken();
  return request(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

function empRequest(url, options = {}) {
  const token = getEmployeeToken();
  return request(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

export const adminAuthApi = {
  login: (email, password) =>
    request('/admin-auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  getMe: () => adminRequest('/admin-auth/me'),
  getHrContact: () => adminRequest('/admin-auth/hr-contact'),
  saveHrContact: (hrEmail, hrPhone) =>
    adminRequest('/admin-auth/hr-contact', {
      method: 'PUT',
      body: JSON.stringify({ hrEmail, hrPhone }),
    }),
};

export const api = {
  // Employees (Admin)
  getEmployees: () => adminRequest('/employees'),
  createEmployee: (payload) =>
    adminRequest('/employees', { method: 'POST', body: JSON.stringify(payload) }),
  updateEmployee: (id, payload) =>
    adminRequest(`/employees/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteEmployee: (id) => adminRequest(`/employees/${id}`, { method: 'DELETE' }),

  // Attendance (Admin)
  getAttendance: (year, month) => adminRequest(`/attendance?year=${year}&month=${month}`),
  saveEmployeeAttendance: (employeeId, year, month, records) =>
    adminRequest(`/attendance/${employeeId}`, {
      method: 'PUT',
      body: JSON.stringify({ year, month, records }),
    }),
  saveBulkAttendance: (year, month, entries) =>
    adminRequest('/attendance/bulk', {
      method: 'POST',
      body: JSON.stringify({ year, month, entries }),
    }),
  autofillSundays: (year, month) =>
    adminRequest('/attendance/autofill-sundays', {
      method: 'POST',
      body: JSON.stringify({ year, month }),
    }),
  markHolidayForAll: (year, month, day) =>
    adminRequest('/attendance/mark-holiday', {
      method: 'POST',
      body: JSON.stringify({ year, month, day }),
    }),

  // Salary (Admin)
  getSalaryReport: (year, month) => adminRequest(`/salary?year=${year}&month=${month}`),
  updateSalaryMeta: (employeeId, year, month, payload) =>
    adminRequest(`/salary/${employeeId}/meta`, {
      method: 'PUT',
      body: JSON.stringify({ year, month, ...payload }),
    }),
  downloadPayslipPdf: async (employeeId, empId, year, month) => {
    const token = getAdminToken();
    const res = await fetch(`${API_BASE}/salary/${employeeId}/pdf?year=${year}&month=${month}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || 'Failed to download PDF');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Techneest-Payslip-${empId}-${year}-${String(month).padStart(2, '0')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  },

  // Work Logs (Admin)
  getWorkLogs: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const query = qs.toString();
    return adminRequest(`/worklogs${query ? `?${query}` : ''}`);
  },
};

export const employeeApi = {
  login: (phone, password) =>
    request('/employee-portal/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    }),
  getMe: () => empRequest('/employee-portal/me'),
  getAttendance: (year, month) =>
    empRequest(`/employee-portal/attendance?year=${year}&month=${month}`),
  getSalary: (year, month) =>
    empRequest(`/employee-portal/salary?year=${year}&month=${month}`),
  getTasks: (year, month) => {
    const qs = year && month ? `?year=${year}&month=${month}` : '';
    return empRequest(`/employee-portal/tasks${qs}`);
  },
  startWork: (startNote) =>
    empRequest('/employee-portal/tasks/start', {
      method: 'POST',
      body: JSON.stringify({ startNote }),
    }),
  endWork: (logId, endNote) =>
    empRequest(`/employee-portal/tasks/${logId}/end`, {
      method: 'POST',
      body: JSON.stringify({ endNote }),
    }),
  changePassword: (currentPassword, newPassword) =>
    empRequest('/employee-portal/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  downloadMyPayslipPdf: async (empId, year, month) => {
    const token = getEmployeeToken();
    const res = await fetch(`${API_BASE}/employee-portal/salary/pdf?year=${year}&month=${month}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || 'Failed to download PDF');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Techneest-Payslip-${empId}-${year}-${String(month).padStart(2, '0')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  },
};

// Verify Slip API commented out per user request
// export const verifySlipApi = {
//   verify: (code) => request(`/verify-slip?code=${encodeURIComponent(code)}`),
// };
