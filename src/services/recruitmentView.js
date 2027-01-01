export function safeMeetingLink(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function interviewCategory(row = {}) {
  if (row.status === 'cancelled' || row.teacher_response === 'declined') return 'cancelled';
  if (row.status === 'completed' || row.status === 'no_show') return 'completed';
  if (!row.proposed_by && interviewStart(row)?.getTime() < Date.now()) return 'awaiting';
  return 'upcoming';
}

export function interviewState(row = {}) {
  if (row.teacher_response === 'declined') return 'Declined';
  if (row.status === 'cancelled') return 'Cancelled';
  if (row.status === 'completed') return 'Held';
  if (row.status === 'no_show') return 'No-show';
  if (row.proposed_by === 'school') return 'School proposed another time';
  if (row.proposed_by === 'teacher') return 'Reschedule requested';
  if (interviewStart(row)?.getTime() < Date.now()) return 'Awaiting outcome';
  if (row.teacher_response === 'accepted') return 'Confirmed';
  return 'Awaiting response';
}

export function interviewStart(row = {}) {
  if (!row.interview_date || !row.interview_time) return null;
  const start = new Date(String(row.interview_date).slice(0, 10) + 'T' + String(row.interview_time) + '+01:00');
  return Number.isNaN(start.getTime()) ? null : start;
}

export function teacherRecruitmentItems(data, jobs, applications, normalizeJob) {
  const map = (row, interview) => {
    const received = new Date(row.created_at || '');
    const validDate = !Number.isNaN(received.getTime());
    const jobId = String(row.job_id || '');
    const job = jobs.find(item => String(item.job_id || item.id) === jobId);
    const application = !row.application_id ? undefined : applications.find(item => String(item.application_id || item.id) === String(row.application_id || ''));
    const school = row.school || { id: row.school_id || row.school_user_id, name: row.school_name, location: row.school_location, logo_url: row.logo_url, is_verified: Boolean(Number(row.school_verified)) };
    const jobPayload = row.job || { job_id: row.job_id, title: row.job_title, description: row.job_description, responsibilities: row.job_responsibilities, requirements: row.job_requirements };
    const status = interview ? row.status : row.status || 'sent';
    return {
      key: (interview ? 'interview-' : 'invitation-') + (interview ? row.interview_id : row.invitation_id),
      invitationId: row.invitation_id,
      interviewId: row.interview_id,
      kind: interview ? 'interview' : 'apply',
      school: school.name || row.school_name || 'School',
      schoolDetails: school,
      schoolLocation: school.location || row.school_location || '',
      role: jobPayload.title || row.job_title || 'Teaching opportunity',
      receivedAt: validDate ? received.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recently',
      receivedTimestamp: validDate ? received.getTime() : 0,
      expiresAt: null,
      daysRemaining: null,
      status,
      isHistory: interview ? interviewCategory(row) !== 'upcoming' : status !== 'sent',
      details: interview ? row.candidate_message || row.instructions || '' : row.message || '',
      jobId,
      jobPayload,
      jobRecord: job || normalizeJob(jobPayload),
      application: application ? { ...application, interview: interview ? row : application.interview } : undefined,
      payload: interview ? { ...row, interview: row } : row,
      notification: null,
    };
  };
  return [
    ...(data?.interviews || []).map(row => map(row, true)),
    ...(data?.invitations || []).map(row => map(row, false)),
  ].sort((a,b) => b.receivedTimestamp - a.receivedTimestamp);
}
