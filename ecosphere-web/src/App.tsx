import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { GuestRoute } from './components/GuestRoute';
import { Toaster } from 'react-hot-toast';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import EnvironmentalDashboard from './pages/EnvironmentalDashboard';
import SocialDashboard from './pages/SocialDashboard';
import ApprovalQueue from './pages/ApprovalQueue';
import GovernanceDashboard from './pages/GovernanceDashboard';
import ESGPolicies from './pages/ESGPolicies';
import Audits from './pages/Audits';
import ComplianceIssues from './pages/ComplianceIssues';
import Gamification from './pages/Gamification';
import Passport from './pages/Passport';
import BadgeCelebration from './components/BadgeCelebration';
import { RoleGuard } from './components/RoleGuard';
import { DevRoleSwitcher } from './components/DevRoleSwitcher';

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <Router>
          <Toaster position="top-right" />
          <BadgeCelebration />
          <DevRoleSwitcher />
          <Routes>
            <Route element={<GuestRoute />}>
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/environmental" element={<EnvironmentalDashboard />} />
              <Route path="/social" element={<SocialDashboard />} />
              <Route path="/gamification" element={<Gamification />} />
              <Route path="/passport" element={<Passport />} />
              <Route path="/approval-queue" element={<ApprovalQueue />} />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/governance" element={
                <RoleGuard allowedRoles={['Admin', 'ESGManager', 'DeptHead', 'Employee']}>
                  <GovernanceDashboard />
                </RoleGuard>
              } />
              <Route path="/governance/policies" element={
                <RoleGuard allowedRoles={['Admin', 'ESGManager', 'DeptHead', 'Employee']}>
                  <ESGPolicies />
                </RoleGuard>
              } />
              <Route path="/governance/audits" element={
                <RoleGuard allowedRoles={['Admin', 'ESGManager']}>
                  <Audits />
                </RoleGuard>
              } />
              <Route path="/governance/compliance-issues" element={
                <RoleGuard allowedRoles={['Admin', 'ESGManager', 'DeptHead', 'Employee']}>
                  <ComplianceIssues />
                </RoleGuard>
              } />
            </Route>
          </Routes>
        </Router>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
