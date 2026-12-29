import { useEffect, useState } from 'react';
import { getApiData } from '../services/api';
import { profileService } from '../services/profileService';

const yes = [true, 'true', 1, '1'];
const no = [false, 'false', 0, '0'];

export function schoolSetupFlag(account) {
  if (['search', 'pending'].includes(account?.school_onboarding?.state)) return false;
  if (yes.includes(account?.onboarding_required ?? account?.setup_required)) return false;
  const completed = account?.setup_completed ?? account?.setupComplete ?? account?.profile_complete
    ?? account?.is_profile_complete ?? account?.setupCompleted;
  if (yes.includes(completed)) return true;
  if (no.includes(completed)) return false;
}

// The same /me response supplies the membership check and the onboarding state.
// A person's login name and phone do not establish that their school is ready.
export function useSchoolSetup({ user, token, setUser }, role, pathname, enabled) {
  const [result, setResult] = useState(null);
  // Keep the verified setup route mounted through a server-confirmed role change.
  // Dashboard routes still recheck scope independently.
  const key = pathname === '/sch-info'
    ? [token, user?.user_id, pathname].join(':')
    : [token, role, user?.school_id, pathname].join(':');
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    let checking = false;
    async function refresh() {
      if (checking) return;
      checking = true;
      try {
        const response = await profileService.getMe();
        if (!current) return;
        const data = getApiData(response);
        const fresh = data.user ?? data.account;
        if (response.data?.success === false || !fresh?.role) throw new Error('Account access unavailable');
        const profile = data.school_profile ?? data.profile ?? data.school;
        const isSchool = ['school', 'school_admin'].includes(fresh.role);
        const schoolId = isSchool ? fresh.school_id ?? profile?.school_id : null;
        const onboardingChanged = JSON.stringify(fresh.school_onboarding ?? null) !== JSON.stringify(user.school_onboarding ?? null);
        const changed = fresh.role !== role || (isSchool && schoolId !== undefined && schoolId !== user.school_id);
        const complete = schoolSetupFlag(data) ?? schoolSetupFlag(profile) ?? schoolSetupFlag(fresh)
          ?? (changed ? undefined : schoolSetupFlag(user))
          ?? Boolean(profile?.school_name && (profile.address || profile.state || profile.city || profile.lga));
        if (changed) {
          sessionStorage.removeItem('staffroom_school_profile');
          sessionStorage.removeItem('staffroom_jobs_cache');
          sessionStorage.removeItem('staffroom_applications_cache');
        }
        if (changed || onboardingChanged || (isSchool && (schoolSetupFlag(user) !== complete || (!complete && profile && !user.school_profile)))) {
          const next = changed ? { ...fresh } : { ...user };
          next.school_onboarding = fresh.school_onboarding ?? null;
          if (isSchool) {
            next.school_id = schoolId;
            next.setup_completed = complete;
            next.onboarding_required = !complete;
            next.school_profile = profile;
          } else {
            next.school_id = null;
            next.school_profile = null;
            next.setup_completed = !next.school_onboarding;
            next.onboarding_required = Boolean(next.school_onboarding);
          }
          sessionStorage.setItem('staffroom_user', JSON.stringify(next));
          setUser(next);
        }
        setResult({ key, ok: true });
      } catch {
        if (current) setResult({ key, ok: false });
      } finally {
        checking = false;
      }
    }

    refresh();
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => {
      current = false;
      window.removeEventListener('focus', refresh);
      window.clearInterval(timer);
    };
  }, [enabled, key, role, user, setUser]);

  return result?.key === key ? result.ok : undefined;
}
