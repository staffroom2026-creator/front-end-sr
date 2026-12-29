import { Navigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/authContext.js';
import { profileService } from '../services/profileService';

const getSetupFlag = (profile = {}) => {
  const setupFlag =
    profile?.setup_completed ??
    profile?.setupComplete ??
    profile?.profile_complete ??
    profile?.is_profile_complete ??
    profile?.setupCompleted;

  if (setupFlag === true || setupFlag === 'true' || setupFlag === 1 || setupFlag === '1') {
    return true;
  }

  if (setupFlag === false || setupFlag === 'false' || setupFlag === 0 || setupFlag === '0') {
    return false;
  }

  return undefined;
};

const hasCompletedSchoolProfile = (profile = {}, account = {}) => {
  const setupFlag = getSetupFlag(profile);
  if (setupFlag !== undefined) {
    return setupFlag;
  }

  return Boolean(
    profile?.school_name ||
    account?.full_name ||
    profile?.school_type ||
    profile?.address ||
    profile?.city ||
    profile?.state ||
    profile?.country ||
    profile?.email ||
    account?.email ||
    profile?.phone ||
    account?.phone
  );
};

export default function ProtectedRoute({ children, allowedRoles = [], requireSchoolProfile = false }) {
  const { user, token, loading, setUser } = useAuth();
  const location = useLocation();
  const [profileCheck, setProfileCheck] = useState(null);
  const [scopeCheck, setScopeCheck] = useState(null);
  const role = String(user?.role || user?.user_role || user?.account_type || '').trim().toLowerCase();
  const needsScopeCheck = Boolean(token && ['user','school'].includes(role) && allowedRoles.length);
  const scopeKey = `${token}:${role}:${location.pathname}`;
  useEffect(() => {
    if (!needsScopeCheck) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const res = await profileService.getMe();
        const payload = res?.data?.data ?? res?.data ?? {};
        const fresh = payload.user;
        if (!active || !fresh?.role) return;
        if (fresh.role !== role || (role === 'school' && fresh.school_id !== undefined && fresh.school_id !== user?.school_id)) {
          const next = { ...fresh, setup_completed: payload.profile?.setup_completed ?? true };
          sessionStorage.setItem('staffroom_user', JSON.stringify(next));
          sessionStorage.removeItem('staffroom_school_profile');
          sessionStorage.removeItem('staffroom_jobs_cache');
          sessionStorage.removeItem('staffroom_applications_cache');
          setUser(next);
        }
        setScopeCheck({ key: scopeKey, ok: true });
      } catch {
        if (active) setScopeCheck({ key: scopeKey, ok: false });
      }
    };
    refresh();
    window.addEventListener('focus', refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => { active = false; window.removeEventListener('focus', refresh); window.clearInterval(interval); };
  }, [needsScopeCheck, scopeKey, role, setUser, user?.school_id]);
  const needsProfileCheck = Boolean(token && requireSchoolProfile && role === 'school');
  const userSetupFlag =
    user?.setup_completed ??
    user?.setupComplete ??
    user?.profile_complete ??
    user?.is_profile_complete ??
    user?.setupCompleted;
  const profileCheckKey = `${token}:${role}:${user?.user_id || user?.id || user?.email || ''}`;
  const profileCheckPending = needsProfileCheck && userSetupFlag === undefined && (
    profileCheck?.key !== profileCheckKey || profileCheck?.user !== user
  );

  useEffect(() => {
    if (!profileCheckPending) return undefined;

    let active = true;
    profileService.getMe()
      .then((response) => {
        const payload = response?.data?.data ?? response?.data ?? {};
        const profile = payload?.profile || payload?.teacher_profile || payload?.school_profile || payload?.school || payload || {};
        const account = payload?.user || {};
        const complete = hasCompletedSchoolProfile(profile, account);

        if (active) setProfileCheck({ key: profileCheckKey, user, complete });
      })
      .catch(() => {
        if (active) setProfileCheck({ key: profileCheckKey, user, complete: true });
      });

    return () => {
      active = false;
    };
  }, [profileCheckKey, profileCheckPending, user]);

  if (loading) {
    return <div data-launch-pending="" className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-gray-700">Loading...</div>;
  }

  if (!token || !user) {
    return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles.length && !allowedRoles.includes(role)) {
    const route = { user: '/account', teacher: '/teacher-dashboard', school: '/school-dashboard' }[role] || '/signin';
    return <Navigate to={route} replace />;
  }
  if (needsScopeCheck && scopeCheck?.key !== scopeKey) return <div data-launch-pending="" className="flex min-h-screen items-center justify-center">Checking account access...</div>;
  if (needsScopeCheck && !scopeCheck?.ok) return <div className="flex min-h-screen items-center justify-center">Unable to verify access. Reconnect and refresh.</div>;

  const onboardingRequired = user?.onboarding_required === true || user?.onboarding_required === 'true' || user?.onboarding_required === 1 || user?.onboarding_required === '1';
  if (onboardingRequired && requireSchoolProfile && role === 'school' && location.pathname !== '/sch-info') {
    return <Navigate to="/sch-info" replace state={{ from: location.pathname }} />;
  }

  if (profileCheckPending) {
    return <div data-launch-pending="" className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-gray-700">Loading profile...</div>;
  }

  const hasKnownSetupState = userSetupFlag !== undefined;
  const knownIsComplete = hasKnownSetupState && (userSetupFlag === true || userSetupFlag === 'true' || userSetupFlag === 1 || userSetupFlag === '1');

  if (requireSchoolProfile && role === 'school' && hasKnownSetupState && !knownIsComplete) {
    return <Navigate to="/sch-info" replace state={{ from: location.pathname }} />;
  }

  if (requireSchoolProfile && role === 'school' && profileCheck?.key === profileCheckKey && profileCheck?.user === user && !profileCheck.complete && !hasKnownSetupState) {
    return <Navigate to="/sch-info" replace state={{ from: location.pathname }} />;
  }

  return children;
}
