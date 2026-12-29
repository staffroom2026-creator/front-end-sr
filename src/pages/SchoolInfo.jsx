import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/authContext.js';
import { schoolSetupFlag } from '../context/useSchoolSetup';
import { profileService } from '../services/profileService';
import { apiErrorMessage, getApiData } from '../services/api';
import SchoolLayout from '../components/schoolSignup/SchoolLayout';
import SchoolSearch from '../components/schoolSignup/SchoolSearch';
import { ClaimedSchool, SchoolDetails } from '../components/schoolSignup/SchoolDetails';
import ConfirmRole from '../components/schoolSignup/ConfirmRole';

function signupDraft(user) {
  try {
    const draft = JSON.parse(localStorage.getItem('staffroom_school_signup_draft'));
    if (draft?.email && draft.email.toLowerCase() === user?.email?.toLowerCase()) return draft;
  } catch {
    // The account can still finish setup without a local registration draft.
  }
  return {};
}

async function createSchool(school, position) {
  if (school.logo) {
    const data = new FormData();
    data.append('logo', school.logo);
    await profileService.uploadLogo(data);
  }
  return profileService.updateSchool({
    school_name: school.name.trim(),
    school_type: school.type,
    country: school.country,
    state: school.state.trim(),
    lga: school.city.trim(),
    address: school.address.trim() || school.city.trim(),
    location: [school.city.trim(), school.state.trim(), school.country].join(', '),
    ...(school.separateContact && { email: school.email.trim() }),
    phone: school.phone.trim(),
    administrator_role: position,
    setup_completed: true,
  });
}

export default function SchoolInfo() {
  const { user, setUser, logout } = useAuth();
  const setupComplete = schoolSetupFlag(user);
  const profile = user.school_profile || {};
  const [draft] = useState(() => signupDraft(user));
  const [query, setQuery] = useState(() => {
    const name = profile.school_name;
    return draft.schoolName || (name && name !== user.full_name && name !== 'New School' ? name : '');
  });
  const [view, setView] = useState('search');
  const [school, setSchool] = useState(null);
  const [role, setRole] = useState({ name: '', custom: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  if (view === 'complete') return <Navigate to="/sch-info/complete" replace />;

  if (view === 'pending') {
    return (
      <SchoolLayout view="pending">
        <h1>School access pending</h1>
        <p>Your account is waiting for school access. Staffroom will need to confirm your authority before you can manage the school.</p>
        <div className="school-actions">
          <button type="button" className="school-btn outline-btn" onClick={logout}>Sign out</button>
          <Link className="school-btn" to="/contact">Contact support</Link>
        </div>
      </SchoolLayout>
    );
  }

  if (setupComplete) return <Navigate to="/school-dashboard" replace />;
  if (setupComplete === undefined) return <SchoolLayout view="pending">Loading your school profile…</SchoolLayout>;

  function selectSchool(record) {
    setSchool(record);
    setRole({ name: '', custom: '' });
    setError('');
    setView(record.id != null && record.claimed !== false ? 'claimed' : 'details');
  }

  function addSchool() {
    const separateContact = Boolean(profile.school_id || user.school_id);
    selectSchool({
      name: query.trim(),
      country: profile.country || 'Nigeria',
      state: profile.state || '',
      city: profile.city || profile.lga || '',
      address: profile.address || '',
      type: profile.school_type || '',
      separateContact,
      email: separateContact ? profile.email || '' : user.email || draft.email || '',
      phone: separateContact ? profile.phone || '' : profile.phone || user.phone || draft.phone || '',
      logo: null,
    });
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const existing = school.id != null;
    const position = role.name === 'Other' ? role.custom.trim() : role.name;
    if (!position || (existing && school.claimed !== false)) return;
    setSaving(true);
    setError('');

    try {
      const response = existing
        ? await profileService.claimSchool(school.id, { administrator_role: position })
        : await createSchool(school, position);
      const data = getApiData(response);
      const savedProfile = data.school_profile ?? data.school ?? data.profile ?? data;
      if (response.data?.success === false || data.success === false) {
        throw new Error(response.data?.message || 'Could not complete your school setup.');
      }
      if (existing && (response.status === 202 || data.claim_status === 'pending' || data.status === 'pending')) {
        setView('pending');
        return;
      }
      const complete = schoolSetupFlag(data) ?? schoolSetupFlag(savedProfile);
      const wrongSchool = savedProfile.school_id != null && String(savedProfile.school_id) !== String(school.id);
      const claimConfirmed = data.claim_status ? data.claim_status === 'approved' : complete === true;
      if (complete === false || (existing && (!claimConfirmed || wrongSchool))) {
        throw new Error('School setup has not been confirmed. Please contact support.');
      }

      const nextUser = {
        ...user,
        setup_completed: true,
        onboarding_required: false,
        school_profile: { school_name: school.name.trim(), ...savedProfile },
      };
      sessionStorage.setItem('staffroom_user', JSON.stringify(nextUser));
      setUser(nextUser);
      if (draft.email) localStorage.removeItem('staffroom_school_signup_draft');
      localStorage.removeItem('staffroom_verification_email');
      localStorage.removeItem('staffroom_verification_role');
      setView('complete');
    } catch (err) {
      const status = err.response?.status;
      if (existing && status === 409) {
        setSchool({ ...school, claimed: true });
        setView('claimed');
      } else if (existing && (status === 404 || status === 405)) {
        setError('School claims are unavailable. Please contact Staffroom support to request access.');
      } else {
        setError(apiErrorMessage(err, 'Unable to save your school profile right now.'));
      }
    } finally {
      setSaving(false);
    }
  }

  const backToSearch = () => setView('search');
  return (
    <SchoolLayout view={view} step={view === 'search' ? undefined : view === 'role' ? 2 : 1}>
      {view === 'search' && (
        <SchoolSearch query={query} onQuery={setQuery} onSelect={selectSchool} onAdd={addSchool} />
      )}
      {view === 'claimed' && <ClaimedSchool school={school} onBack={backToSearch} />}
      {view === 'details' && (
        <SchoolDetails school={school} onChange={setSchool} onBack={backToSearch}
          onContinue={() => setView('role')} />
      )}
      {view === 'role' && (
        <ConfirmRole schoolName={school.name.trim()} role={role} onChange={setRole}
          onBack={() => { setView('details'); setError(''); }} onSubmit={submit} saving={saving} error={error} />
      )}
    </SchoolLayout>
  );
}
