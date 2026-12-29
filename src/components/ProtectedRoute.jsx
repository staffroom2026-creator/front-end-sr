import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/authContext.js';
import { schoolSetupFlag, useSchoolSetup } from '../context/useSchoolSetup';

export default function ProtectedRoute({ children, allowedRoles = [], requireSchoolProfile = false }) {
  const auth = useAuth();
  const { user, token, loading } = auth;
  const location = useLocation();
  const role = String(user?.role || user?.user_role || user?.account_type || '').trim().toLowerCase();
  const needsScopeCheck = Boolean(!loading && token && allowedRoles.length && ['user', 'school', 'school_admin'].includes(role));
  const accessVerified = useSchoolSetup(auth, role, location.pathname, needsScopeCheck);

  if (loading) {
    return <div data-launch-pending="" className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-gray-700">Loading...</div>;
  }

  if (!token || !user) {
    return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  }

  if (needsScopeCheck && !accessVerified) {
    return <div data-launch-pending={accessVerified === undefined ? '' : undefined} className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-gray-700">
      {accessVerified === undefined ? 'Checking account access…' : 'Unable to verify access. Reconnect and refresh.'}
    </div>;
  }

  if (allowedRoles.length && !allowedRoles.includes(role)) {
    const route = { user: user.school_onboarding?.state ? '/sch-info' : '/account', teacher: '/teacher-dashboard', school: '/school-dashboard', school_admin: '/school-dashboard' }[role];
    return <Navigate to={route || '/signin'} replace />;
  }

  if (role === 'user') {
    const setup = ['search', 'pending'].includes(user.school_onboarding?.state);
    if (location.pathname === '/sch-info' && !setup) return <Navigate to="/account" replace />;
    if (location.pathname === '/account' && setup) return <Navigate to="/sch-info" replace />;
  }

  if (requireSchoolProfile && schoolSetupFlag(user) !== true) {
    return <Navigate to="/sch-info" replace state={{ from: location.pathname }} />;
  }

  return children;
}
