import { ChevronLeft, ChevronRight, Crown, Ellipsis, User, Users } from 'lucide-react';

const roles = [
  ['Proprietor / Owner', 'I own or am a co-owner of the school.', <Crown size={18} />],
  ['Principal', 'I am the head of the school (e.g., Principal, Headteacher).', <User size={18} />],
  ['HR Manager', 'I manage recruitment and staff administration for the school.', <Users size={18} />],
  ['Other', 'I have an administrative role with authority at the school.', <Ellipsis size={18} />],
];

export default function ConfirmRole({ schoolName, role, onChange, onBack, onSubmit, saving, error }) {
  return (
    <form onSubmit={onSubmit}>
      <h1>Confirm your role at the school</h1>
      <p>Let us know your official position at {schoolName}. This helps us confirm your authority to manage the school on Staffroom.</p>
      <fieldset disabled={saving}>
        <legend className="sr-only">Your role</legend>
        {roles.map(([name, description, icon]) => (
          <label key={name} className="school-role-choice">
            <input type="radio" name="role" value={name} checked={role.name === name}
              required onChange={() => onChange({ ...role, name })} />
            <span className="school-icon">{icon}</span>
            <span>
              <strong>{name}{name === 'Other' && ' (Please specify)'}</strong>
              <small>{description}</small>
            </span>
          </label>
        ))}
        {role.name === 'Other' && (
          <label className="school-role-other">Your official position <em>*</em>
            <input type="text" required pattern=".*\S.*" maxLength={100} value={role.custom}
              placeholder="Enter your role" onChange={e => onChange({ ...role, custom: e.target.value })} />
          </label>
        )}
      </fieldset>
      {error && <p className="school-error" role="alert">{error}</p>}
      <div className="school-actions">
        <button className="school-btn outline-btn" type="button" onClick={onBack} disabled={saving}>
          <ChevronLeft size={16} /> Back
        </button>
        <button className="school-btn" type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Continue'} <ChevronRight size={16} />
        </button>
      </div>
    </form>
  );
}
