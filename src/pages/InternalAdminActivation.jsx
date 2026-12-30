import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiArrowRight, FiCheck, FiEye, FiEyeOff, FiLock, FiMail, FiX } from 'react-icons/fi';
import { MdHouse } from 'react-icons/md';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/authContext.js';
import { adminActivation } from '../services/managedRecruitmentService';
import './InternalAdminActivation.css';

function PasswordField({ label, placeholder, temporary, disabled }) {
  const [visible, setVisible] = useState(false);
  const id = temporary ? 'temporary_password' : 'password';
  return (
    <div>
      <label htmlFor={id}>{label} <span aria-hidden="true">*</span></label>
      <div className="activation-input">
        <FiLock aria-hidden="true" />
        <input id={id} name={id} required disabled={disabled}
          type={visible ? 'text' : 'password'} placeholder={placeholder}
          autoComplete={temporary ? 'current-password' : 'new-password'}
          minLength={temporary ? undefined : 12} maxLength={temporary ? undefined : 72} />
        <button type="button" disabled={disabled} aria-label={`${visible ? 'Hide' : 'Show'} ${temporary ? 'temporary' : 'new'} password`}
          onClick={() => setVisible(value => !value)}>
          {visible ? <FiEyeOff /> : <FiEye />}
        </button>
      </div>
    </div>
  );
}

function ActivationForm({ token }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('checking');
  const [showToast, setShowToast] = useState(false);
  const invalidLink = !/^[a-f0-9]{64}$/.test(token);

  useEffect(() => {
    if (invalidLink) return;
    let active = true;
    adminActivation.inspect(token).then(invite => {
      if (!active) return;
      if (!invite?.email) throw new Error('This invitation is missing an email address.');
      setEmail(invite.email);
      setStatus('ready');
    }).catch(err => {
      if (!active) return;
      setError(err.message || 'Unable to check this invitation.');
      setStatus('invalid');
    });
    return () => { active = false; };
  }, [invalidLink, token]);

  useEffect(() => {
    if (status !== 'redirecting') return;
    const timer = setTimeout(() => {
      navigate('/internal-admin-dashboard', { replace: true, state: { justActivated: true } });
    }, showToast ? 1700 : 0);
    return () => clearTimeout(timer);
  }, [status, showToast, navigate]);

  async function activate(event) {
    event.preventDefault();
    if (status !== 'ready') return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const password = values.get('password');
    const temporary = values.get('temporary_password');
    if (password === temporary) {
      setError('Choose a new password different from the temporary password.');
      return;
    }
    setStatus('activating');
    setError('');
    try {
      await adminActivation.activate({ token, temporary_password: temporary, password });
    } catch (err) {
      setError(err.message || 'Activation failed. Please try again.');
      setStatus('ready');
      return;
    }

    form.reset();
    window.history.replaceState(window.history.state, '', window.location.pathname);
    setShowToast(true);
    setStatus('signing-in');
    try {
      const { data } = await login({ email, password });
      if (data?.token && data.user?.role === 'police' && data.email_verified !== false && data.user.email_verified !== false) {
        setStatus('redirecting');
        return;
      }
    } catch {
      // Acceptance already succeeded. Never ask the user to reuse the invite.
    }
    setStatus('sign-in-required');
  }

  const disabled = status !== 'ready';
  return (
    <main className="admin-activation">
      <Link className="activation-home" to="/"><BrandLogo /></Link>
      {showToast && (
        <div className="activation-toast" role="status">
          <span><FiCheck aria-hidden="true" /></span>Activation successful
          <button type="button" aria-label="Dismiss activation message" onClick={() => setShowToast(false)}><FiX /></button>
        </div>
      )}
      <section className="activation-card" aria-labelledby="activation-title">
        <div className="activation-brand"><MdHouse aria-hidden="true" />Staffroom</div>
        <h1 id="activation-title">Activate Your Account</h1>
        {invalidLink || status === 'invalid' ? (
          <>
            <p className="activation-error" role="alert">{invalidLink ? 'This invitation link is invalid.' : error}</p>
            <p>Open the full link in your latest invitation email or ask your administrator for a new invitation.</p>
            <Link className="activation-submit" to="/internal-admin/signin">Sign in <FiArrowRight /></Link>
          </>
        ) : status === 'checking' ? (
          <p role="status">Checking your invitation…</p>
        ) : status === 'sign-in-required' ? (
          <>
            <p role="status">Your account is active. Sign in with your new password to continue.</p>
            <Link className="activation-submit" to="/internal-admin/signin" replace>Sign in <FiArrowRight /></Link>
          </>
        ) : (
          <>
            <p>Use the temporary password from your invitation email to activate your Staffroom administrator account.</p>
            <div className="activation-instructions">
              <FiMail aria-hidden="true" />
              <div>
                <strong>Temporary password</strong>
                Enter the temporary password from your invitation email, then create a new password of 12 to 72 characters to activate your account.
              </div>
            </div>
            <form onSubmit={activate}>
              <div className="activation-email">
                <label htmlFor="activation-email">Email Address</label>
                <div className="activation-input is-readonly">
                  <FiMail aria-hidden="true" />
                  <input id="activation-email" name="email" type="email" autoComplete="username" readOnly value={email} title={email} />
                  <span><FiLock aria-hidden="true" /> Read-only</span>
                </div>
              </div>
              <PasswordField label="Temporary Password" temporary disabled={disabled}
                placeholder="Paste temporary password" />
              <PasswordField label="Confirm New Password" disabled={disabled} placeholder="Confirm your new password" />
              {error && <p className="activation-error" role="alert">{error}</p>}
              <button className="activation-submit" disabled={disabled} type="submit">
                {status === 'activating' ? 'Activating…' : status === 'signing-in' ? 'Signing in…' : 'Activate Your Account'}
                <FiArrowRight aria-hidden="true" />
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}

export default function InternalAdminActivation() {
  const { hash } = useLocation();
  return <ActivationForm key={hash} token={hash.slice(1)} />;
}
