import { ArrowRight, Bell, Briefcase, Check, Info, Mail } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/authContext.js';
import SchoolLayout from '../components/schoolSignup/SchoolLayout';

const nextSteps = [
  [<Mail size={16} />, "We'll review your details and confirm your authority."],
  [<Bell size={16} />, "We'll notify you by email once your school is verified."],
  [<Briefcase size={16} />, 'In the meantime, you can explore your dashboard and set up your school profile.'],
];

export default function SchoolSetupComplete() {
  const { user } = useAuth();
  const name = user.school_profile?.school_name;
  if (!name) return <Navigate to="/school-dashboard" replace />;

  return (
    <SchoolLayout view="success">
      <div className="school-check" aria-hidden="true">
        <Check size={32} strokeWidth={3} />
        <svg width="36" height="40" viewBox="0 0 36 40">
          <path d="M5 11 7 3 M22 19 29 12 M26 34 34 36" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </div>
      <h1>Your school setup is successful!</h1>
      <p>{name} has been added to Staffroom.</p>
      <div className="school-notice">
        <Info size={24} />
        <div>
          <h2>Verification required</h2>
          <p>To unlock full recruitment features (e.g., posting jobs), we need to verify your authority at the school. This usually takes 1–2 business days.</p>
        </div>
      </div>
      <h2>What happens next?</h2>
      <ul>
        {nextSteps.map(([icon, step]) => (
          <li key={step}><span className="school-icon">{icon}</span>{step}</li>
        ))}
      </ul>
      <div className="school-actions">
        <Link className="school-btn outline-btn" to="/school-dashboard" state={{ openSchoolProfile: true }} replace>
          Explore dashboard
        </Link>
        <Link className="school-btn" to="/school-dashboard" replace>Go to dashboard <ArrowRight size={16} /></Link>
      </div>
    </SchoolLayout>
  );
}
