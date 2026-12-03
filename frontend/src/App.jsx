import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { SystemProvider } from './context/SystemContext';
import EmergencyLockdownOverlay from './components/EmergencyLockdownOverlay';
import PwaInstallPrompt from './components/pwa/PwaInstallPrompt';
import { ProtectedRoute, PublicRoute } from './components/RouteGuards';
import Home from './pages/Home';
import ParentCheck from './pages/ParentCheck';
import AuthForm from './pages/AuthForm';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import SuperAdminSettings from './pages/SuperAdminSettings';
import Overview from './pages/Overview';
import Principal from './pages/Principal';
import Admin from './pages/Admin';
import Teachers from './pages/Teachers';
import Students from './pages/Students';
import Profile from './pages/Profile';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminHome from './pages/admin/AdminHome';
import AdminStudents from './pages/admin/AdminStudents';
import AdminClasses from './pages/admin/AdminClasses';
import AdminProfile from './pages/admin/AdminProfile';
import PrincipalDashboard from './pages/principal/PrincipalDashboard';
import PrincipalHome from './pages/principal/PrincipalHome.jsx';
import PrincipalTeacher from './pages/principal/PrincipalTeacher.jsx';
import PrincipalHolidays from './pages/principal/PrincipalHolidays';
import PrincipalHistory from './pages/principal/PrincipalHistory.jsx';
import PrincipalProfile from './pages/principal/PrincipalProfile.jsx';
import TeacherDashboard from './pages/teacher/TeacherDashboard.jsx';
import TeacherStudents from './pages/teacher/TeacherStudents.jsx';
import TeacherAttendance from './pages/teacher/TeacherAttendance.jsx';
import TeacherProfile from './pages/teacher/TeacherProfile.jsx';
import StudentDashboard from './pages/student/StudentDashboard';
import StudentAttendance from './pages/student/StudentAttendance';
import StudentHistory from './pages/student/StudentHistory';
import StudentProfile from './pages/student/StudentProfile';
import AdminHolidays from './pages/admin/AdminHolidays';
import AdminHistory from './pages/admin/AdminHistory';
import TeacherHistory from './pages/teacher/TeacherHistory.jsx';
import StudentCards from './pages/StudentCards';
import VerifyCertificate from './pages/VerifyCertificate';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LanguageProvider>
          <SystemProvider>
            <EmergencyLockdownOverlay />
            <PwaInstallPrompt />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/parent-check" element={<ParentCheck />} />
              <Route path="/verify-certificate" element={<VerifyCertificate />} />
              <Route path="/verify-certificate/:certId" element={<VerifyCertificate />} />
              <Route path="/student-cards" element={<StudentCards />} />
              <Route path="/login" element={<PublicRoute><AuthForm mode="login" /></PublicRoute>} />
              <Route path="/register" element={<PublicRoute><AuthForm mode="register" /></PublicRoute>} />
              <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
              <Route path="/reset-password/:token" element={<ResetPassword />} />
              <Route
                path="/super-admin"
                element={<ProtectedRoute role="super_admin"><SuperAdminDashboard /></ProtectedRoute>}
              >
                <Route index element={<Overview />} />
                <Route path="principal" element={<Principal />} />
                <Route path="admin" element={<Admin />} />
                <Route path="teachers" element={<Teachers />} />
                <Route path="students" element={<Students />} />
                <Route path="settings" element={<SuperAdminSettings />} />
                <Route path="profile" element={<Profile />} />
              </Route>
              <Route
                path="/admin"
                element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>}
              >
                <Route index element={<AdminHome />} />
                <Route path="students" element={<AdminStudents />} />
                <Route path="classes" element={<AdminClasses />} />
                <Route path="holidays" element={<AdminHolidays />} />
                <Route path="history" element={<AdminHistory />} />
                <Route path="profile" element={<AdminProfile />} />
              </Route>
              <Route
                path="/principal"
                element={<ProtectedRoute role="principal"><PrincipalDashboard /></ProtectedRoute>}
              >
                <Route index element={<PrincipalHome />} />
                <Route path="teacher" element={<PrincipalTeacher />} />
                <Route path="history" element={<PrincipalHistory />} />
                <Route path="holidays" element={<PrincipalHolidays />} />
                <Route path="profile" element={<PrincipalProfile />} />
              </Route>
              <Route
                path="/teacher"
                element={<ProtectedRoute role="teacher"><TeacherDashboard /></ProtectedRoute>}
              >
                <Route index element={<Navigate to="students" replace />} />
                <Route path="students" element={<TeacherStudents />} />
                <Route path="attendance" element={<TeacherAttendance />} />
                <Route path="profile" element={<TeacherProfile />} />
                <Route path="history" element={<TeacherHistory />} />
              </Route>
              <Route
                path="/student"
                element={<ProtectedRoute role="student"><StudentDashboard /></ProtectedRoute>}
              >
                <Route index element={<StudentAttendance />} />
                <Route path="history" element={<StudentHistory />} />
                <Route path="profile" element={<StudentProfile />} />
              </Route>
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
            <ToastContainer position="top-right" autoClose={3000} />
          </SystemProvider>
        </LanguageProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}