import test from 'node:test';
import assert from 'node:assert/strict';
import { teacherRecruitmentItems, interviewCategory, interviewState, interviewStart, safeMeetingLink } from '../src/services/recruitmentView.js';

const normalize = x => x;
const base = { interview_id: 'direct-1', school_id: 'school-1', school_name: 'Fictional School', teacher_user_id: 'teacher-1', job_id: 'job-1', job_title: 'Teacher', interview_date:'2099-01-02', interview_time:'14:30:00', status:'scheduled', teacher_response:'accepted', version:3 };

test('direct interview persists without an application, even after notification deletion', () => {
  const [item] = teacherRecruitmentItems({interviews:[base],invitations:[]}, [], [], normalize);
  assert.equal(item.interviewId, 'direct-1');
  assert.equal(item.application, undefined);
  assert.equal(item.payload.interview.version, 3);
  assert.equal(item.status, 'scheduled');
  assert.equal(item.notification, null);
  assert.equal(item.isHistory, false);
});
test('history supports more than one interview for same job', () => {
  const records = teacherRecruitmentItems({interviews:[base,{...base,interview_id:'direct-2'}],invitations:[]}, [], [], normalize);
  assert.equal(records.length,2);
  assert.notEqual(records[0].key, records[1].key);
});
test('accepted and requested future interviews remain scheduled; past interview is not completed without attendance', () => {
  assert.equal(interviewCategory(base),'upcoming');
  assert.equal(interviewState(base),'Confirmed');
  const past = {...base,interview_date:'2000-01-01'};
  assert.equal(interviewCategory(past),'awaiting');
  assert.equal(interviewState(past),'Awaiting outcome');
  assert.equal(interviewState({...base,proposed_by:'teacher'}),'Reschedule requested');
  assert.equal(interviewState({...base,proposed_by:'school'}),'School proposed another time');
  assert.equal(interviewCategory({...base,teacher_response:'declined'}),'cancelled');
  assert.equal(interviewState({...base,status:'no_show'}),'No-show');
  assert.equal(interviewCategory({...base,status:'completed'}),'completed');
});
test('calendar uses West Africa Time consistently', () => {
  assert.equal(interviewStart(base).toISOString(),'2099-01-02T13:30:00.000Z');
});
test('ordinary invitation remains an invitation even if the message says interview', () => {
  const [item] = teacherRecruitmentItems({interviews:[], invitations:[{invitation_id:'invite-1',message:'Interview process',status:'sent',school_name:'Fictional School'}]}, [], [], normalize);
  assert.equal(item.kind,'apply');
  assert.equal(item.invitationId,'invite-1');
});

test('meeting links require HTTPS and no embedded credentials', () => {
  assert.equal(safeMeetingLink('https://example.invalid/meeting'),'https://example.invalid/meeting');
  for (const url of ['not-a-url','http://example.invalid','https://user@example.invalid','data:text/plain,test'])
    assert.equal(safeMeetingLink(url),'');
});
