import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";

import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";

import Dashboard from "./pages/Dashboard";
import FileEvents from "./pages/FileEvents";
import SystemEvents from "./pages/SystemEvents";
import NetworkEvents from "./pages/NetworkEvents";
import USBEvents from "./pages/USBEvents";
import LogEvents from "./pages/LogEvents";
import Evidence from "./pages/Evidence";
import Reports from "./pages/Reports";
import Analytics from "./pages/Analytics";
import Search from "./pages/Search";
import Login from "./pages/Login";
import Register from "./pages/Register";
import UserManagement from "./pages/UserManagement";
import ProcessMonitor from "./pages/ProcessMonitor";

import "./styles/sidebar.css";
import "./styles/navbar.css";
import "./styles/cards.css";
import "./styles/login.css";

function Layout() {
  return (
    <div className="app">
      <Sidebar />

      <div className="main-content">
        <Navbar />

        <main className="content-viewport">
          <Routes>
            {/* Dashboard */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />

            {/* Live Process Telemetry */}
            <Route
              path="/process-monitor"
              element={
                <ProtectedRoute>
                  <ProcessMonitor />
                </ProtectedRoute>
              }
            />

            {/* File Integrity Watchdog */}
            <Route
              path="/file-events"
              element={
                <ProtectedRoute>
                  <FileEvents />
                </ProtectedRoute>
              }
            />

            {/* Host System Telemetry */}
            <Route
              path="/system-events"
              element={
                <ProtectedRoute>
                  <SystemEvents />
                </ProtectedRoute>
              }
            />

            {/* Network Sockets */}
            <Route
              path="/network-events"
              element={
                <ProtectedRoute>
                  <NetworkEvents />
                </ProtectedRoute>
              }
            />

            {/* USB Media Watchdog */}
            <Route
              path="/usb-events"
              element={
                <ProtectedRoute>
                  <USBEvents />
                </ProtectedRoute>
              }
            />

            {/* System Audit Syslog */}
            <Route
              path="/log-events"
              element={
                <ProtectedRoute>
                  <LogEvents />
                </ProtectedRoute>
              }
            />

            {/* Evidence Cryptographic Vault */}
            <Route
              path="/evidence"
              element={
                <ProtectedRoute>
                  <Evidence />
                </ProtectedRoute>
              }
            />

            {/* Forensic Reports */}
            <Route
              path="/reports"
              element={
                <ProtectedRoute>
                  <Reports />
                </ProtectedRoute>
              }
            />

            {/* Telemetry Analytics */}
            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <Analytics />
                </ProtectedRoute>
              }
            />

            {/* Correlation Search Console */}
            <Route
              path="/search"
              element={
                <ProtectedRoute>
                  <Search />
                </ProtectedRoute>
              }
            />

            {/* Admin User Management - Strictly Admin Role Guarded */}
            <Route
              path="/users"
              element={
                <ProtectedRoute requireAdmin={true}>
                  <UserManagement />
                </ProtectedRoute>
              }
            />

            {/* Unknown Route Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function PublicRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  return isAuthenticated ? <Navigate to="/" replace /> : children;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            }
          />

          <Route
            path="/register"
            element={
              <PublicRoute>
                <Register />
              </PublicRoute>
            }
          />

          <Route path="/*" element={<Layout />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
