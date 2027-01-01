import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import BrandLogo from '../BrandLogo';
import schoolPhoto from '../../assets/school-signup.webp';
import './schoolSignup.css';

const steps = ['Create account', 'Set up your school', 'Confirm role', 'Complete'];

function Progress({ step }) {
  return (
    <ol className="school-steps" aria-label="School setup progress">
      {steps.map((name, index) => (
        <li key={name} aria-current={step === index ? 'step' : undefined}
          className={index < step ? 'is-done' : ''}>
          <span>{index < step && <Check size={14} strokeWidth={2.5} />}</span>
          {index < step && <span className="sr-only">Completed </span>}
          {name}
        </li>
      ))}
    </ol>
  );
}

export function SignupPhoto() {
  return (
    <aside className="school-photo">
      <img src={schoolPhoto} alt="" />
      <Link to="/" aria-label="Staffroom home" />
    </aside>
  );
}

export function SchoolPanel({ view, step, children }) {
  return (
    <div className="school-signup signup-split">
      <Link to="/" className="school-mobile-brand"><BrandLogo /></Link>
      <main className={'school-panel school-' + view}>
        {step !== undefined && <Progress step={step} />}
        {children}
      </main>
    </div>
  );
}

export default function SchoolLayout(props) {
  return (
    <>
      <SignupPhoto />
      <SchoolPanel {...props} />
    </>
  );
}
