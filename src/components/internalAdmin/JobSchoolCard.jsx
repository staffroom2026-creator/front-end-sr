import { useEffect, useRef, useState } from 'react';
import { Building2, CircleCheck, MapPin, X } from 'lucide-react';
import { API_ORIGIN, apiErrorMessage, getApiData } from '../../services/api';
import { internalAdminService } from '../../services/internalAdminService';

function assetUrl(value) {
  if (!value) return '';
  return /^https?:\/\//i.test(value) ? value : API_ORIGIN + '/' + String(value).replace(/^\/+/, '');
}

const label = value => String(value || '').replace(/[_-]/g, ' ').replace(/\b\w/g, char => char.toUpperCase());

export default function JobSchoolCard({ job, canViewSchool }) {
  const dialog = useRef(null);
  const [profile, setProfile] = useState(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [brokenLogo, setBrokenLogo] = useState('');
  const schoolId = canViewSchool && job.school_id;

  useEffect(() => {
    if (!schoolId) return;
    let current = true;
    internalAdminService.getSchool(schoolId).then(response => {
      if (!current) return;
      if (response.data?.success === false) throw new Error(response.data.message);
      const data = getApiData(response);
      setProfile(data.school || data);
    }).catch(err => {
      if (current) setError(apiErrorMessage(err, 'Unable to load the school profile.'));
    });
    return () => { current = false; };
  }, [schoolId, retry]);

  if(!canViewSchool)return <section className="ia-jd-card ia-jd-school"><div className="ia-jd-school-info"><div className="ia-jd-school-title"><h3>{job.school}</h3></div><p><MapPin size={14} aria-hidden="true" />{job.location}</p></div></section>;
  const school = profile || job.school_profile || {};
  const name = school.school_name || school.name || job.school;
  const logo = assetUrl(school.logo_url || school.school_logo || job.school_logo);
  const cover = assetUrl(school.cover_url || job.school_cover);
  const location = [school.lga || school.city, school.state || job.state].filter(Boolean).join(', ')
    || school.location || job.school_location || job.location;
  const status = label(school.verification_status || job.school_verification_status || job.verification_status);
  const verified = status.toLowerCase() === 'verified';
  const type = label(school.school_type || job.school_type);
  const level = label(school.education_level || job.education_level || job.teaching_level || job.education);
  const tags = [...new Set([['Private', 'Public'].includes(type) ? type + ' School' : type, level].filter(Boolean))];
  const details = [
    ['School type', tags.join(' · ')],
    ['Location', [location, school.country || job.country].filter(Boolean).join(', ')],
    ['Address', school.address || job.address],
    ['Verification', status],
    ['Email', school.contact_email || school.email],
    ['Phone', school.phone],
    ['Website', school.website],
  ];

  return (
    <section className="ia-jd-card ia-jd-school">
      <div className="ia-jd-cover" style={cover ? { backgroundImage: 'url(' + JSON.stringify(cover) + ')' } : undefined} />
      <div className="ia-jd-school-info">
        <div className="ia-jd-logo">
          {logo && brokenLogo !== logo
            ? <img src={logo} alt="" onError={() => setBrokenLogo(logo)} />
            : <Building2 aria-hidden="true" size={28} />}
        </div>
        <div className="ia-jd-school-title">
          <h3>{name}</h3>
          {status && <span className={verified ? 'is-verified' : ''}>
            {verified && <CircleCheck size={12} aria-hidden="true" />}{status}
          </span>}
        </div>
        <p><MapPin size={14} aria-hidden="true" />{location}</p>
        {tags.length > 0 && <div className="ia-jd-tags">
          {tags.map(tag => <span className="ia-jd-tag" key={tag}>{tag}</span>)}
        </div>}
        {schoolId && (
          <>
            <button type="button" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}>View Full Profile</button>
            <dialog ref={dialog} aria-labelledby="job-school-name">
              <div className="ia-jd-school-title">
                <h3 id="job-school-name">{name}</h3>
                <button type="button" onClick={() => dialog.current.close()} aria-label="Close school profile"><X size={20} /></button>
              </div>
              {error ? (
                <div role="alert">
                  <p>{error}</p>
                  <button type="button" onClick={() => { setError(''); setRetry(n => n + 1); }}>Try again</button>
                </div>
              ) : !profile ? <p role="status">Loading school profile…</p> : (
                <>
                  {(school.about || school.description) && <p>{school.about || school.description}</p>}
                  <dl>{details.filter(([, value]) => value).map(([field, value]) => (
                    <div key={field}><dt>{field}</dt><dd>{value}</dd></div>
                  ))}</dl>
                </>
              )}
            </dialog>
          </>
        )}
      </div>
    </section>
  );
}
