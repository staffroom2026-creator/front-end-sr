import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Info } from 'lucide-react';
import authHero from '../assets/auth-hero.webp';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/authContext.js';
import { apiErrorMessage } from '../services/api';
import AuthRecovery from '../components/AuthRecovery';
import useAppRelease from '../hooks/useAppRelease';
import { isNetworkFailure } from '../services/networkDiagnostics';
import './SignUp.css';

const passwordRules = [
  { label: 'At least 8 characters', test: (value) => value.length >= 8 },
  { label: 'One uppercase letter', test: (value) => /[A-Z]/.test(value) },
  { label: 'One lowercase letter', test: (value) => /[a-z]/.test(value) },
  { label: 'One number', test: (value) => /\d/.test(value) },
  { label: 'One special character', test: (value) => /[^A-Za-z0-9]/.test(value) },
];

const accountFields = [
  ['firstName', 'First name', 'text', 'given-name'],
  ['lastName', 'Last name', 'text', 'family-name'],
  ['email', 'Email address', 'email', 'email'],
  ['phone', 'Phone number', 'tel', 'tel'],
  ['password', 'Password', 'password', 'new-password'],
  ['confirmPassword', 'Confirm password', 'password', 'new-password'],
];

export default function SignUp() {
  const navigate = useNavigate();
  const outdated = useAppRelease();
  const [interrupted, setInterrupted] = useState(false);
  const { register } = useAuth();
  const { state } = useLocation();
  const claimedSchool = state?.schoolClaim ? state.schoolName : '';
  const [params, setParams] = useSearchParams();
  const requestedRole = params.get('role') ?? (state?.schoolClaim ? 'school' : 'teacher');
  const role = requestedRole === 'school' ? 'school' : 'teacher';
  const isSchool = role === 'school';
  const setRole = (nextRole) => {
    if (loading || role === nextRole) return;
    setError('');
    setInterrupted(false);
    setShowPassword(false);
    setShowConfirm(false);
    setParams({ ...Object.fromEntries(params), role: nextRole }, { replace: true, state });
  };
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const handlePhoneChange = (event) => {
    setForm((currentForm) => ({
      ...currentForm,
      phone: event.target.value.replace(/\D/g, ''),
    }));
  };

  const passwordsDoNotMatch = Boolean(form.confirmPassword) && form.password !== form.confirmPassword;
  const validPassword = passwordRules.every((rule) => rule.test(form.password));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInterrupted(false);

    if (loading || outdated) return;
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setError('Enter your first and last name.');
      return;
    }

    if (!agreedToTerms) {
      setError('You must agree to the terms and conditions to continue.');
      return;
    }

    if (!validPassword) {
      setError('Your password does not meet all requirements.');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const emailToVerify = form.email.trim();
      const result = await register({
        full_name: [form.firstName.trim(), form.lastName.trim()].join(' '),
        first_name: form.firstName.trim(),
        last_name: form.lastName.trim(),
        email: emailToVerify,
        phone: form.phone,
        password: form.password,
        role,
        terms: 1,
        ...(isSchool && { school_type: 'private', school_onboarding: 'search_first' }),
      });
      if (result?.success === false) throw new Error(result.message || 'Registration failed. Please try again.');

      localStorage.setItem('staffroom_verification_email', emailToVerify);
      localStorage.setItem('staffroom_verification_role', role);
      if (isSchool) {
        localStorage.setItem('staffroom_school_signup_draft', JSON.stringify({
          email: emailToVerify, phone: form.phone, schoolName: claimedSchool,
        }));
      }
      navigate('/verify-email', { state: { email: emailToVerify, role } });
    } catch (err) {
      if (isNetworkFailure(err)) {
        setInterrupted(true);
        setError(navigator.onLine === false
          ? 'You are offline. Reconnect and check for a verification email before trying again.'
          : 'We could not confirm your registration. Check for a verification email before trying again.');
      } else {
        setError(apiErrorMessage(err, 'Registration failed. Please try again.'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="su-layout">
      <div className="su-photo-panel">
        <img src={authHero} alt="" className="su-photo-img" />
        <div className="su-photo-overlay" />
        <Link to="/" className="su-logo" aria-label="Staffroom home">
          <BrandLogo className="brand-logo-image--white" />
        </Link>
        <div className="su-photo-quote">
          <p>Ready to connect, teach, or hire?<br />Join Staffroom today.</p>
        </div>
      </div>

      <main className="su-form-panel">
        <div className="su-form-inner">
          <h1 className="su-title">Create an account</h1>

          <div className="su-card">
            <div className="su-role-section">
              <p id="signup-role-label" className="su-role-label">Sign up as</p>
              <div className="su-role-pills" role="group" aria-labelledby="signup-role-label" data-role={role}>
                <button type="button" id="signup-role-teacher" className="su-pill"
                  aria-pressed={!isSchool} disabled={loading} onClick={() => setRole('teacher')}>
                  Teacher
                </button>
                <button type="button" id="signup-role-admin" className="su-pill"
                  aria-pressed={isSchool} disabled={loading} onClick={() => setRole('school')}>
                  School
                </button>
              </div>
              <div className="su-school-guide" aria-hidden={!isSchool}>
                <div>
                  <p id="school-signup-note">
                    <Info size={16} aria-hidden="true" />
                    <span>
                      <strong>Administrator account</strong>
                      {state?.schoolClaim
                        ? 'Use the designated email for ' + (claimedSchool || 'your school') + ' so Staffroom can review your access request.'
                        : 'Use your school’s designated email to request access, or verify your email and sign in to set up a new school.'}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="su-form" aria-describedby={isSchool ? 'school-signup-note' : undefined}>
              <AuthRecovery outdated={outdated} interrupted={interrupted} busy={loading} />
              {error && <p className="su-error" role="alert">{error}</p>}

              {accountFields.map(([key, label, type, autoComplete]) => {
                const secret = type === 'password';
                const visible = key === 'password' ? showPassword : showConfirm;
                const toggle = key === 'password' ? setShowPassword : setShowConfirm;
                const id = 'signup-' + (key === 'confirmPassword' ? 'confirm-password' : key.toLowerCase());
                return (
                  <div key={key} className="su-required-group">
                    <label className="su-required-label" htmlFor={id}>{label} <span aria-hidden="true">*</span></label>
                    <div className="su-input-wrap">
                      <input id={id} name={key} type={secret && visible ? 'text' : type}
                        inputMode={key === 'phone' ? 'numeric' : undefined} required autoComplete={autoComplete}
                        placeholder={label} value={form[key]}
                        aria-invalid={key === 'confirmPassword' ? passwordsDoNotMatch : undefined}
                        onChange={key === 'phone' ? handlePhoneChange : (e) => setForm({ ...form, [key]: e.target.value })}
                        className={secret ? 'su-input su-input--icon' : 'su-input'} />
                      {secret && (
                        <button type="button" className="su-eye-btn" aria-controls={id}
                          aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
                          onClick={() => toggle(!visible)}>
                          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              <ul className="su-password-rules" aria-label="Password requirements">
                {passwordRules.map((rule) => {
                  const satisfied = rule.test(form.password);
                  return (
                    <li key={rule.label} className={satisfied ? 'is-satisfied' : ''}>
                      {satisfied ? (
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
                      ) : (
                        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" /></svg>
                      )}
                      {rule.label}
                    </li>
                  );
                })}
              </ul>
              {passwordsDoNotMatch && <p className="su-password-error" role="alert">Passwords do not match.</p>}

              <label className="su-terms-row" htmlFor="signup-terms">
                <input id="signup-terms" type="checkbox" required className="su-checkbox"
                  checked={agreedToTerms} onChange={(e) => setAgreedToTerms(e.target.checked)} />
                <span className="su-terms-text">
                  I confirm that I agree to the{' '}
                  <Link to="/terms" target="_blank" rel="noopener" className="su-terms-link">terms and conditions</Link>
                  {' '}<span className="su-required-marker" aria-hidden="true">*</span>
                </span>
              </label>

              <button id="signup-submit-btn" type="submit"
                disabled={loading || outdated || !agreedToTerms} className="su-submit-btn">
                {loading ? (
                  <><svg className="su-spin" width="16" height="16" fill="none" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>Signing up…</>
                ) : isSchool ? <>Continue <ArrowRight size={16} /></> : 'Sign Up'}
              </button>
            </form>

            <p className="su-footer-text">
              Already have a Staffroom account?{' '}
              <Link to="/signin" className="su-signin-link">Sign in.</Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
