import { ArrowLeft, ArrowRight, Building2, Calendar, ExternalLink, Info, MapPin, User, Users } from 'lucide-react';
import { Country, State } from 'country-state-city';
import { Link } from 'react-router-dom';

function SchoolHeader({ children }) {
  return (
    <header>
      <h1>Set up your school</h1>
      <p>{children}</p>
    </header>
  );
}

function Back({ onBack, search }) {
  return (
    <button className="school-btn outline-btn" type="button" onClick={onBack}>
      <ArrowLeft size={16} /> {search ? 'Back to search' : 'Back'}
    </button>
  );
}

export function ClaimedSchool({ school, onBack }) {
  const date = new Date(school.claimedAt);
  const claimedOn = school.claimedAt && !Number.isNaN(date.valueOf())
    ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    : 'Not available';
  const canEmail = /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(school.contact);
  return (
    <>
      <SchoolHeader>We found an existing school on Staffroom. Please review the details below.</SchoolHeader>
      <div className="school-notice school-warning">
        <span className="school-icon"><Users size={20} /></span>
        <div>
          <h2>{school.claimed ? 'This school has already been claimed' : 'Claim status unavailable'}</h2>
          <p>{school.claimed
            ? school.name + ' is already managed by an administrator on Staffroom.'
            : 'Please contact Staffroom to confirm who manages this school.'}</p>
        </div>
      </div>
      <section className="school-card">
        <div className="school-identity">
          <span className="school-icon"><Building2 size={22} /></span>
          <div>
            <h2>{school.name}</h2>
            <p><MapPin size={15} />{school.location}</p>
          </div>
          {school.claimed && <span className="school-badge">Already claimed</span>}
        </div>
        {school.claimed && (
          <dl className="school-claim-data">
            <div>
              <dt><span className="school-icon"><User size={16} /></span>Claimed by</dt>
              <dd>{school.claimedBy || 'Not disclosed'}</dd>
            </div>
            <div>
              <dt><span className="school-icon"><Calendar size={16} /></span>Claimed on</dt>
              <dd>{claimedOn}</dd>
            </div>
          </dl>
        )}
      </section>
      <div className="school-notice school-help">
        <Info size={18} />
        <div>
          <h2>What can you do?</h2>
          <p>If you’re part of this school’s leadership team, you can contact the current administrator to request access or ask them to add you as a school admin.</p>
        </div>
      </div>
      <div className="school-actions">
        <Back onBack={onBack} search />
        {canEmail ? (
          <a className="school-btn" href={'mailto:' + school.contact + '?subject=' + encodeURIComponent('Staffroom access for ' + school.name)}>
            Contact administrator <ExternalLink size={14} />
          </a>
        ) : (
          <Link className="school-btn" to="/contact" target="_blank" rel="noopener">Contact support <ExternalLink size={14} /></Link>
        )}
      </div>
    </>
  );
}

function ReadOnlyFields({ school }) {
  return (
    <>
      {['name', 'country', 'state', 'city', 'address'].map(key => (
        <label key={key} className={key === 'name' ? 'full-width' : ''}>
          {key === 'name' ? 'School name' : key[0].toUpperCase() + key.slice(1)}
          {['country', 'state'].includes(key)
            ? <select disabled><option>{school[key] || 'Not provided'}</option></select>
            : <input readOnly value={school[key] || 'Not provided'} />}
        </label>
      ))}
      <div className="school-notice full-width">
        <Info size={20} />
        <p>By claiming this school, you'll become the official administrator and manage the school's recruitment on Staffroom.</p>
      </div>
    </>
  );
}

function NewSchoolFields({ school, onChange }) {
  const countries = Country.getAllCountries();
  const country = countries.find(item => item.name === school.country);
  const states = country ? State.getStatesOfCountry(country.isoCode) : [];
  const field = key => ({
    value: school[key],
    onChange: event => onChange({ ...school, [key]: event.target.value }),
  });
  return (
    <>
      <label className="full-width">School name <em>*</em>
        <input {...field('name')} required pattern=".*\S.*" autoComplete="organization" />
      </label>
      <label>Country <em>*</em>
        <select required value={school.country} onChange={e => onChange({ ...school, country: e.target.value, state: '', city: '' })}>
          {countries.map(item => <option key={item.isoCode}>{item.name}</option>)}
        </select>
      </label>
      <label>State <em>*</em>
        {states.length ? (
          <select required value={school.state} onChange={e => onChange({ ...school, state: e.target.value, city: '' })}>
            <option value="">Select state</option>
            {states.map(item => <option key={item.isoCode}>{item.name}</option>)}
          </select>
        ) : <input {...field('state')} placeholder="State or region" required pattern=".*\S.*" />}
      </label>
      <label>City <em>*</em><input {...field('city')} required pattern=".*\S.*" placeholder="City" /></label>
      <label>Address<input {...field('address')} placeholder="Street address (optional)" autoComplete="street-address" /></label>
      <label>School type <em>*</em>
        <select required {...field('type')}>
          <option value="">Select school type</option>
          <option value="private">Private</option>
          <option value="public">Public</option>
          <option value="international">International</option>
        </select>
      </label>
      <label>School phone <em>*</em><input {...field('phone')} type="tel" required pattern=".*[0-9].*" autoComplete="tel" /></label>
      {school.separateContact ? (
        <label className="full-width">School email <em>*</em>
          <input {...field('email')} type="email" required placeholder="Enter the school contact email" />
        </label>
      ) : school.email && <label className="full-width">Account email<input value={school.email} readOnly /></label>}
      {school.logo ? (
        <p className="full-width">Selected logo • {school.logo.name}{' '}
          <button type="button" onClick={() => onChange({ ...school, logo: null })}>Remove</button>
        </p>
      ) : (
        <label className="full-width">School logo (optional)
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => onChange({ ...school, logo: e.target.files[0] })} />
        </label>
      )}
    </>
  );
}

export function SchoolDetails({ school, onChange, onBack, onContinue }) {
  const existing = school.id != null;
  return (
    <form onSubmit={e => { e.preventDefault(); onContinue(); }}>
      <SchoolHeader>
        {existing
          ? 'We found an existing school on Staffroom. Please review the details below and claim it for your school.'
          : 'Enter your school’s details to add it to Staffroom.'}
      </SchoolHeader>
      {existing && (
        <div className="school-identity">
          <span className="school-icon"><Building2 size={22} /></span>
          <div>
            <h2>{school.name}</h2>
            <p>This school exists on Staffroom but hasn't been claimed by an administrator.</p>
          </div>
          <span className="school-badge">Not yet claimed</span>
        </div>
      )}
      <section className="school-card">
        <h2>School details</h2>
        <div className="school-fields">
          {existing ? <ReadOnlyFields school={school} /> : <NewSchoolFields school={school} onChange={onChange} />}
        </div>
      </section>
      <div className="school-actions">
        <Back onBack={onBack} />
        <button className="school-btn" type="submit">
          {existing ? 'Claim this school' : 'Continue'} <ArrowRight size={16} />
        </button>
      </div>
    </form>
  );
}
