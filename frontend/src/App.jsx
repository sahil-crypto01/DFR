import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";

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
import UserManagement from "./pages/UserManagement";
import ProcessMonitor from "./pages/ProcessMonitor";

import "./styles/sidebar.css";
import "./styles/navbar.css";
import "./styles/cards.css";
import "./styles/login.css";

function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");

  return token ? children : <Navigate to="/login" replace />;
}

function Layout() {
  return (
    <div className="app">
      <Sidebar />

      <div className="main-content">
        <Navbar />

        <div style={{ padding: "25px" }}>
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

            {/* NEW Process Monitor */}
            <Route
              path="/process-monitor"
              element={
                <ProtectedRoute>
                  <ProcessMonitor />
                </ProtectedRoute>
              }
            />

            {/* Existing Modules */}

            <Route
              path="/file-events"
              element={
                <ProtectedRoute>
                  <FileEvents />
                </ProtectedRoute>
              }
            />

            <Route
              path="/system-events"
              element={
                <ProtectedRoute>
                  <SystemEvents />
                </ProtectedRoute>
              }
            />

            <Route
              path="/network-events"
              element={
                <ProtectedRoute>
                  <NetworkEvents />
                </ProtectedRoute>
              }
            />

            <Route
              path="/usb-events"
              element={
                <ProtectedRoute>
                  <USBEvents />
                </ProtectedRoute>
              }
            />

            <Route
              path="/log-events"
              element={
                <ProtectedRoute>
                  <LogEvents />
                </ProtectedRoute>
              }
            />

            <Route
              path="/evidence"
              element={
                <ProtectedRoute>
                  <Evidence />
                </ProtectedRoute>
              }
            />

            <Route
              path="/reports"
              element={
                <ProtectedRoute>
                  <Reports />
                </ProtectedRoute>
              }
            />

            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <Analytics />
                </ProtectedRoute>
              }
            />

            <Route
              path="/search"
              element={
                <ProtectedRoute>
                  <Search />
                </ProtectedRoute>
              }
            />

            <Route
              path="/users"
              element={
                <ProtectedRoute>
                  <UserManagement />
                </ProtectedRoute>
              }
            />

            {/* Redirect Unknown Routes */}
            <Route path="*" element={<Navigate to="/" replace />} />

          </Routes>
        </div>
      </div>
    </div>
  );
}

function App() {
  const token = localStorage.getItem("token");

  return (
    <BrowserRouter>
      <Routes>

        <Route
          path="/login"
          element={
            token
              ? <Navigate to="/" replace />
              : <Login />
          }
        />

        <Route path="/*" element={<Layout />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;