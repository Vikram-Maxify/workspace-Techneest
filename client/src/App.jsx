import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarCheck2,
  IndianRupee,
  ClipboardList,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import {
  api,
  adminAuthApi,
  employeeApi,
  getAdminToken,
  setAdminToken,
  getEmployeeToken,
  setEmployeeToken,
} from './api';
import Dashboard from './components/Dashboard.jsx';
import Employees from './components/Employees.jsx';
import Attendance from './components/Attendance.jsx';
import SalarySheet from './components/SalarySheet.jsx';
import AdminWorkLogs from './components/AdminWorkLogs.jsx';
import AdminLogin from './components/AdminLogin.jsx';
import EmployeeLogin from './components/EmployeeLogin.jsx';
import EmployeePortal from './components/EmployeePortal.jsx';
import EmployeeChangePassword from './components/EmployeeChangePassword.jsx';
import HomePage from './components/HomePage.jsx';
// import VerifySlip from './components/VerifySlip.jsx'; // Commented out per user request

function isEmployeeRoute(pathname) {
  return pathname.startsWith('/employee');
}

function isAdminRoute(pathname) {
  return pathname.startsWith('/admin');
}

export default function App() {
  const now = new Date();
  const [pathname, setPathname] = useState(window.location.pathname);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [employees, setEmployees] = useState([]);
  const [salarySummary, setSalarySummary] = useState(null);
  const [toast, setToast] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Admin auth state
  const [admin, setAdmin] = useState(null);
  const [checkingAdminAuth, setCheckingAdminAuth] = useState(true);

  // Employee auth state
  const [loggedInEmployee, setLoggedInEmployee] = useState(null);
  const [checkingEmpAuth, setCheckingEmpAuth] = useState(false);

  const navigatePath = useCallback((nextPath) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
  }, []);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  // Verify admin session on /admin routes
  useEffect(() => {
    if (!isAdminRoute(pathname)) {
      setCheckingAdminAuth(false);
      return;
    }
    const token = getAdminToken();
    if (!token) {
      setAdmin(null);
      setCheckingAdminAuth(false);
      return;
    }
    if (admin) {
      if (pathname === '/admin/login') navigatePath('/admin');
      setCheckingAdminAuth(false);
      return;
    }
    setCheckingAdminAuth(true);
    adminAuthApi
      .getMe()
      .then((res) => {
        setAdmin(res.admin);
        if (pathname === '/admin/login') navigatePath('/admin');
      })
      .catch(() => {
        setAdminToken('');
        setAdmin(null);
      })
      .finally(() => setCheckingAdminAuth(false));
  }, [pathname, admin, navigatePath]);

  // Load admin data when logged in on /admin routes
  const loadCoreData = useCallback(async () => {
    if (!isAdminRoute(pathname) || !admin) return;
    try {
      const [empList, salRes] = await Promise.all([
        api.getEmployees(),
        api.getSalaryReport(year, month),
      ]);
      setEmployees(empList);
      setSalarySummary(salRes);
    } catch (err) {
      if (err.status === 401) {
        setAdminToken('');
        setAdmin(null);
      } else {
        notify(err.message, 'error');
      }
    }
  }, [pathname, admin, year, month, notify]);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData]);

  // Verify employee session on /employee routes
  useEffect(() => {
    if (!isEmployeeRoute(pathname)) return;
    const token = getEmployeeToken();
    if (!token) {
      setLoggedInEmployee(null);
      return;
    }
    if (loggedInEmployee) return;

    setCheckingEmpAuth(true);
    employeeApi
      .getMe()
      .then((res) => {
        setLoggedInEmployee(res.employee);
        if (pathname === '/employee/login') {
          navigatePath('/employee');
        }
      })
      .catch(() => {
        setEmployeeToken('');
        setLoggedInEmployee(null);
      })
      .finally(() => setCheckingEmpAuth(false));
  }, [pathname, loggedInEmployee, navigatePath]);

  // PUBLIC VERIFY SLIP ROUTE (Commented out per user request)
  // if (pathname.startsWith('/verify')) {
  //   return <VerifySlip />;
  // }

  // EMPLOYEE PORTAL ROUTES (/employee/login & /employee)
  if (isEmployeeRoute(pathname)) {
    if (checkingEmpAuth) {
      return (
        <div className="login-page">
          <div className="login-card" style={{ textAlign: 'center' }}>
            Checking session...
          </div>
        </div>
      );
    }

    if (!loggedInEmployee) {
      return (
        <>
          <EmployeeLogin
            onSuccess={(emp) => {
              setLoggedInEmployee(emp);
              navigatePath('/employee');
              notify(`Welcome, ${emp.name}!`, 'success');
            }}
          />
          {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
        </>
      );
    }

    if (loggedInEmployee.mustChangePassword) {
      return (
        <>
          <EmployeeChangePassword
            employee={loggedInEmployee}
            onChanged={(updatedEmp) => {
              setLoggedInEmployee(updatedEmp);
              notify('Password updated! You can now start your work.', 'success');
            }}
            onLogout={() => {
              setLoggedInEmployee(null);
              navigatePath('/employee/login');
              notify('Logged out', 'info');
            }}
          />
          {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
        </>
      );
    }

    return (
      <>
        <EmployeePortal
          employee={loggedInEmployee}
          onLogout={() => {
            setLoggedInEmployee(null);
            navigatePath('/employee/login');
            notify('Logged out successfully', 'info');
          }}
          notify={notify}
        />
        {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  // HOME / LANDING PAGE (/)
  if (!isEmployeeRoute(pathname) && !isAdminRoute(pathname)) {
    return (
      <>
        <HomePage
          onGoEmployee={() => navigatePath('/employee/login')}
          onGoAdmin={() => navigatePath('/admin/login')}
        />
        {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  // ADMIN LOGIN GATE (/admin/login & /admin)
  if (checkingAdminAuth) {
    return (
      <div className="login-page">
        <div className="login-card" style={{ textAlign: 'center' }}>
          Loading Techneest Admin...
        </div>
      </div>
    );
  }

  if (!admin) {
    return (
      <>
        <AdminLogin
          onSuccess={(adm) => {
            setAdmin(adm);
            navigatePath('/admin');
            notify(`Welcome back, ${adm.name}!`, 'success');
          }}
        />
        {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  function handleAdminLogout() {
    setAdminToken('');
    setAdmin(null);
    setEmployees([]);
    setSalarySummary(null);
    navigatePath('/admin/login');
    notify('Logged out successfully', 'info');
  }

  // ADMIN PANEL
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'employees', label: 'Add / Employees', icon: Users },
    { id: 'attendance', label: 'Attendance Sheet', icon: CalendarCheck2 },
    { id: 'salary', label: 'Salary & Payroll', icon: IndianRupee },
    { id: 'worklogs', label: 'Work Logs / Tasks', icon: ClipboardList },
  ];

  return (
    <div className="app-shell">
      {/* Mobile Top Bar */}
      <header className="mobile-topbar no-print">
        <div className="mobile-topbar-brand">
          <img src="/techneest-logo.png" alt="Techneest" className="mobile-topbar-logo" />
          <span>Techneest</span>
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
          <img
            src="/techneest-logo.png"
            alt="Techneest Logo"
            className="brand-logo"
          />
          <div>
            <h1>Techneest</h1>
            <p>Employee Management</p>
          </div>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-admin-footer">
          <div className="sidebar-admin-email">{admin.email}</div>
          <button
            className="nav-btn"
            style={{ color: '#fca5a5', padding: '9px 12px' }}
            onClick={() => {
              setMobileMenuOpen(false);
              handleAdminLogout();
            }}
          >
            <LogOut size={17} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        {activeTab === 'dashboard' && (
          <Dashboard
            employees={employees}
            salarySummary={salarySummary}
            year={year}
            month={month}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === 'employees' && (
          <Employees employees={employees} onRefresh={loadCoreData} notify={notify} />
        )}
        {activeTab === 'attendance' && (
          <Attendance
            year={year}
            month={month}
            setYear={setYear}
            setMonth={setMonth}
            notify={notify}
          />
        )}
        {activeTab === 'salary' && (
          <SalarySheet
            year={year}
            month={month}
            setYear={setYear}
            setMonth={setMonth}
            notify={notify}
          />
        )}
        {activeTab === 'worklogs' && (
          <AdminWorkLogs
            employees={employees}
            year={year}
            month={month}
            setYear={setYear}
            setMonth={setMonth}
            notify={notify}
          />
        )}
      </main>

      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
