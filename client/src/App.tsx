import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { UserProvider } from './context/UserContext';

import Landing        from './pages/Landing.tsx';
import UserLogin      from './pages/user/UserLogin.tsx';
import UserHome       from './pages/user/UserHome.tsx';
import GroupChat      from './pages/user/GroupChat.tsx';
import AdminLogin     from './pages/admin/AdminLogin.tsx';
import AdminDashboard from './pages/admin/AdminDashboard';
import GroupDetail    from './pages/admin/GroupDetail';

export default function App() {
  return (
    <UserProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/"                      element={<Landing />} />
          {/* User portal */}
          <Route path="/user"                  element={<UserLogin />} />
          <Route path="/user/home"             element={<UserHome />} />
          <Route path="/user/group/:groupId"   element={<GroupChat />} />
          {/* Admin portal */}
          <Route path="/admin"                 element={<AdminLogin />} />
          <Route path="/admin/dashboard"       element={<AdminDashboard />} />
          <Route path="/admin/group/:groupId"  element={<GroupDetail />} />
          {/* Fallback */}
          <Route path="*"                      element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </UserProvider>
  );
}
