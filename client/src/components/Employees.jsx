import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Search, Building2, X } from 'lucide-react';
import { api } from '../api';
import { formatDate, formatINR } from '../utils/constants';

const EMPTY_FORM = {
  name: '',
  empId: '',
  salary: '',
  joiningDate: new Date().toISOString().slice(0, 10),
  designation: '',
  phone: '',
  password: '',
  accountDetails: {
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
    ifscCode: '',
    branchName: '',
  },
};

export default function Employees({ employees, onRefresh, notify }) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const filtered = employees.filter((e) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      e.name.toLowerCase().includes(q) ||
      e.empId.toLowerCase().includes(q) ||
      (e.designation || '').toLowerCase().includes(q) ||
      (e.accountDetails?.bankName || '').toLowerCase().includes(q)
    );
  });

  function openAdd() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(emp) {
    setEditingId(emp._id);
    setForm({
      name: emp.name || '',
      empId: emp.empId || '',
      salary: emp.salary ?? '',
      joiningDate: emp.joiningDate ? emp.joiningDate.slice(0, 10) : '',
      designation: emp.designation || '',
      phone: emp.phone || '',
      password: '',
      accountDetails: {
        bankName: emp.accountDetails?.bankName || '',
        accountHolderName: emp.accountDetails?.accountHolderName || '',
        accountNumber: emp.accountDetails?.accountNumber || '',
        ifscCode: emp.accountDetails?.ifscCode || '',
        branchName: emp.accountDetails?.branchName || '',
      },
    });
    setModalOpen(true);
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function updateAccountField(field, value) {
    setForm((prev) => ({
      ...prev,
      accountDetails: { ...prev.accountDetails, [field]: value },
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        salary: Number(form.salary),
      };
      if (editingId) {
        await api.updateEmployee(editingId, payload);
        notify('Employee updated successfully', 'success');
      } else {
        await api.createEmployee(payload);
        notify('Employee added successfully', 'success');
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(emp) {
    if (!window.confirm(`Delete employee "${emp.name}" (${emp.empId}) and all their attendance records?`)) {
      return;
    }
    try {
      await api.deleteEmployee(emp._id);
      notify('Employee deleted', 'success');
      onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h2>Employees</h2>
          <p>Add and manage employee profiles, monthly salaries, joining dates & bank account details</p>
        </div>
        <div className="toolbar">
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: 10, top: 11, color: '#94a3b8' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 32, width: 240 }}
              placeholder="Search name, ID, bank..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> Add Employee
          </button>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          {filtered.length === 0 ? (
            <div className="empty-state">
              <p style={{ fontSize: 15, fontWeight: 600, color: '#334155' }}>
                {employees.length === 0 ? 'No employees added yet' : 'No matching employees found'}
              </p>
              <p style={{ marginTop: 4, fontSize: 13 }}>
                Click "Add Employee" to register your first staff member.
              </p>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Emp ID</th>
                  <th>Name & Role</th>
                  <th>Monthly Salary</th>
                  <th>Joining Date</th>
                  <th>Bank Account Details</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((emp) => (
                  <tr key={emp._id}>
                    <td>
                      <span className="badge badge-info">{emp.empId}</span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{emp.name}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {[emp.designation, emp.phone].filter(Boolean).join(' • ') || 'Staff'}
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, color: '#065f46' }}>{formatINR(emp.salary)}</td>
                    <td>{formatDate(emp.joiningDate)}</td>
                    <td>
                      {emp.accountDetails?.accountNumber || emp.accountDetails?.bankName ? (
                        <div style={{ fontSize: 12.5 }}>
                          <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <Building2 size={13} color="#64748b" />
                            {emp.accountDetails.bankName || 'Bank'}
                            {emp.accountDetails.branchName ? ` (${emp.accountDetails.branchName})` : ''}
                          </div>
                          <div style={{ color: '#475569' }}>
                            A/C: <strong>{emp.accountDetails.accountNumber || '-'}</strong> | IFSC:{' '}
                            <strong>{emp.accountDetails.ifscCode || '-'}</strong>
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: 12.5 }}>Not added</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn btn-icon"
                        title="Edit Employee"
                        onClick={() => openEdit(emp)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="btn btn-danger-ghost"
                        title="Delete Employee"
                        onClick={() => handleDelete(emp)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingId ? 'Edit Employee' : 'Add New Employee'}</h3>
              <button className="btn btn-icon" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-section-title" style={{ marginTop: 0 }}>
                  Basic Information
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Employee Name *</label>
                    <input
                      className="input"
                      required
                      placeholder="e.g. Amit Verma"
                      value={form.name}
                      onChange={(e) => updateField('name', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>Employee ID *</label>
                    <input
                      className="input"
                      required
                      placeholder="e.g. EMP001"
                      value={form.empId}
                      onChange={(e) => updateField('empId', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>Monthly Salary (₹) *</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      step="any"
                      required
                      placeholder="e.g. 25000"
                      value={form.salary}
                      onChange={(e) => updateField('salary', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>Joining Date *</label>
                    <input
                      className="input"
                      type="date"
                      required
                      value={form.joiningDate}
                      onChange={(e) => updateField('joiningDate', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>Designation</label>
                    <input
                      className="input"
                      placeholder="e.g. Supervisor"
                      value={form.designation}
                      onChange={(e) => updateField('designation', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>Phone Number (For Employee Login) *</label>
                    <input
                      className="input"
                      type="tel"
                      required
                      placeholder="e.g. 9876543210"
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>
                      {editingId
                        ? 'Reset Login Password (Optional)'
                        : 'Login Password (Min 4 chars) *'}
                    </label>
                    <input
                      className="input"
                      type="password"
                      required={!editingId}
                      minLength={4}
                      placeholder={
                        editingId
                          ? 'Leave blank to keep existing password'
                          : 'Set employee login password'
                      }
                      value={form.password}
                      onChange={(e) => updateField('password', e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-section-title">Bank Account Details</div>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Bank Name</label>
                    <input
                      className="input"
                      placeholder="e.g. State Bank of India"
                      value={form.accountDetails.bankName}
                      onChange={(e) => updateAccountField('bankName', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>Account Holder Name</label>
                    <input
                      className="input"
                      placeholder="Same as employee name"
                      value={form.accountDetails.accountHolderName}
                      onChange={(e) => updateAccountField('accountHolderName', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>Account Number</label>
                    <input
                      className="input"
                      placeholder="e.g. 123456789012"
                      value={form.accountDetails.accountNumber}
                      onChange={(e) => updateAccountField('accountNumber', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>IFSC Code</label>
                    <input
                      className="input"
                      placeholder="e.g. SBIN0001234"
                      value={form.accountDetails.ifscCode}
                      onChange={(e) => updateAccountField('ifscCode', e.target.value.toUpperCase())}
                    />
                  </div>
                  <div className="form-group">
                    <label>Branch Name</label>
                    <input
                      className="input"
                      placeholder="e.g. Main Market Branch"
                      value={form.accountDetails.branchName}
                      onChange={(e) => updateAccountField('branchName', e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Update Employee' : 'Save Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
