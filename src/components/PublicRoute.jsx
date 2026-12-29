import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/authContext.js';
import { schoolSetupFlag } from '../context/useSchoolSetup';

export default function PublicRoute({ children }) {
  const { user, token, loading } = useAuth();
  const location = useLocation();
  const role = String(user?.role || user?.user_role || user?.account_type || '').trim().toLowerCase();

  if (loading) {
    return <div data-launch-pending="" className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-gray-700">Loading...</div>;
  }

  if (token && user) {
    const authPages = ['/signup', '/verify-email', '/forgot-password', '/check-email', '/reset-password'];
    if (authPages.includes(location.pathname)) {
      return children;
    }

    if (role === 'school' || role === 'school_admin') {
      // The dashboard guard checks the profile when login didn't supply a setup flag.
      return <Navigate to={schoolSetupFlag(user) === false ? '/sch-info' : '/school-dashboard'} replace />;
    }
    if (role === 'user' && ['/signin', '/admin-signin'].includes(location.pathname)) {
      return <Navigate to={user.school_onboarding?.state ? '/sch-info' : '/account'} replace />;
    }

    if (role && ['teacher', 'admin', 'police'].includes(role)) {
      const dashboardMap = {
        teacher: '/teacher-dashboard',
        admin: '/admin-dashboard',
        police: '/internal-admin-dashboard',
      };

      const redirectTo = dashboardMap[role] || '/';
      const from = location.state?.from && !['/sch-info', '/sch-info/complete', '/teacher-info'].includes(location.state.from)
        ? location.state.from
        : redirectTo;

      if (location.pathname !== from) {
        return <Navigate to={from} replace state={{ from: location.pathname }} />;
      }
    }
  }

  return children;
}
