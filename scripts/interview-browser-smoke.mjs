import { createServer } from 'vite';
import baseConfig from '../vite.config.js';
import { createServer as http } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const school = {school_id:'school-fixture', school_name:'Cedar Fictional School', state:'Edo', address:'Synthetic address', email:'school@example.invalid', setup_completed:true};
const schoolUser = { user_id:'school-user', school_id:school.school_id, role:'school', full_name:'School Fixture', school_name:school.school_name, setup_completed:true, email_verified:true };
const teacher = { user_id:'teacher-fixture', role:'teacher', full_name:'Teacher Fixture', first_name:'Teacher', last_name:'Fixture', email:'teacher@example.invalid', role_title:'Science Teacher', subject:'Science', state:'Edo', location:'Benin City', email_verified:true };
const job = {job_id:'job-fixture', school_id:school.school_id, school_name:school.school_name, title:'Science Teacher', status:'published', location:'Benin City', description:'Synthetic opportunity', teaching_level:'Secondary', employment_type:'full-time'};
const direct = {interview_id:'direct-decline', application_id:null, school_id:school.school_id, school_name:school.school_name, teacher_user_id:teacher.user_id, teacher_name:teacher.full_name, job_id:'job-fixture', job_title:'Decline fixture', interview_date:'2099-03-08', interview_time:'11:00:00', timezone:'Africa/Lagos', duration:45, interview_type:'physical', venue:'Synthetic venue', status:'scheduled', teacher_response:'pending', proposed_by:null, version:1, created_at:'2026-12-31 10:00:00'};
let records = [direct], actions = [], historyCalls = [], errors = [], unavailable = false;
const mock = http(async (req,res) => {
  const url = new URL(req.url,'http://localhost'), chunks=[];
  for await (const chunk of req) chunks.push(chunk);
  let body={};
  try { body=JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch {}
  const schoolRole = req.headers.authorization === 'Bearer mock-school';
  const person = schoolRole ? schoolUser : teacher;
  const pathname=url.pathname;
  let status=200, data={}, message='Mock';
  try {
    if(pathname==='/health') data={service:'Staffroom API'};
    else if(pathname==='/api/profiles/me') data={user:person,profile:schoolRole?school:teacher};
    else if(pathname==='/api/auth/me'||pathname==='/api/auth/verify') data={user:person};
    else if(pathname==='/api/recruitment-history'){
      historyCalls.push([person.role,Number(url.searchParams.get('page'))]);
      if(unavailable){status=503;message='Synthetic history unavailable';}
      else {
        const page=Number(url.searchParams.get('page'));
        assert.equal(Number(url.searchParams.get('limit')),100);
        // Deliberately force multiple pages, including normal invite text that mentions an interview.
        data={interviews:page===1?records.slice(0,1):records.slice(1),invitations:page===2?[{invitation_id:'ordinary',teacher_user_id:teacher.user_id,teacher_name:teacher.full_name,school_id:school.school_id,school_name:school.school_name,job_id:job.job_id,job_title:'Ordinary invitation',message:'Learn about our interview process.',status:'sent'}]:[],page,has_more:page===1};
      }
    }
    else if(pathname==='/api/teachers/teacher-fixture/interview' && req.method==='POST'){
      assert.equal(schoolRole,true);
      assert.equal(body.job_id,job.job_id);
      assert.equal(body.interview_type,'virtual');
      assert.equal(body.interview_date,'2099-03-07');
      assert.equal(body.interview_time,'10:00');
      assert.equal(body.meeting_link,'https://meeting.example.invalid/fixture');
      assert.equal(body.contact_name,'School Contact Fixture');
      assert.equal(body.application_id,undefined);
      assert.equal(typeof body.duration,'number');
      const row={...direct,...body,interview_id:'direct-created',job_title:job.title,interview_time:body.interview_time+':00',venue:null,created_at:'2027-01-01 09:00:00'};
      records.push(row); data={interview:row};
    }
    else if(/^\/api\/interviews\/[^/]+\/response$/.test(pathname)&&req.method==='POST'){
      const row=records.find(x=>x.interview_id===pathname.split('/')[3]);
      assert.ok(row); assert.equal(body.version,row.version);
      actions.push([person.role,row.interview_id,body.action]);
      if(body.action==='accept'){assert.equal(schoolRole,false);row.teacher_response='accepted';}
      else if(body.action==='decline'){assert.equal(schoolRole,false);row.teacher_response='declined';}
      else if(body.action==='request_another_time'){assert.equal(schoolRole,false);assert.ok(body.proposed_date);assert.ok(body.proposed_time);row.previous_response=row.teacher_response;row.teacher_response='reschedule_requested';row.proposed_by='teacher';row.proposed_date=body.proposed_date;row.proposed_time=body.proposed_time;row.response_message=body.message;}
      else if(body.action==='approve_reschedule'){assert.equal(schoolRole,true);assert.equal(row.proposed_by,'teacher');row.interview_date=row.proposed_date;row.interview_time=row.proposed_time;row.proposed_by=null;row.teacher_response='accepted';}
      else if(body.action==='propose_time'){assert.equal(schoolRole,true);assert.equal(body.proposed_time,'14:00');row.previous_response=row.teacher_response;row.proposed_by='school';row.proposed_date=body.proposed_date;row.proposed_time=body.proposed_time;}
      else if(body.action==='accept_proposed_time'){assert.equal(schoolRole,false);assert.equal(body.proposed_date,undefined);assert.equal(body.proposed_time,undefined);assert.equal(row.proposed_by,'school');row.interview_date=row.proposed_date;row.interview_time=row.proposed_time;row.proposed_by=null;row.teacher_response='accepted';}
      else throw Error('Unexpected action: '+body.action);
      row.version++; data={interview:row};
    }
    else if(pathname==='/api/jobs') data={jobs:[job],pagination:{total:1,last_page:1}};
    else if(pathname.startsWith('/api/teachers')||pathname.startsWith('/api/admin/teachers')){
      if(req.method!=='GET') throw Error('Unexpected mutation '+pathname);
      data=pathname.endsWith('/teacher-fixture')?teacher:{teachers:[teacher],pagination:{total:1,last_page:1,per_page:100}};
    }
    else if(pathname==='/api/teacher-invitations/ordinary') data={invitation:{invitation_id:'ordinary',status:'sent',school:{id:school.school_id,name:school.school_name},job}};
    else if(pathname.startsWith('/api/applications')){assert.equal(req.method,'GET');data={applications:[],pagination:{total:0,last_page:1}};}
    else if(pathname.includes('notifications')) data={notifications:[],pagination:{total:0,last_page:1},unread_count:0};
    else if(pathname.includes('saved-teachers')) data={teachers:[],saved_teachers:[]};
    else if(pathname.includes('saved')) data={saved_jobs:[]};
    else if(pathname.includes('profile-views')) data={views:[],summary:{total_views:0},pagination:{total:0,last_page:1}};
    else if(pathname.includes('documents')) data={documents:[]};
    else if(pathname.includes('education')) data={education:[]};
    else if(pathname.includes('experience')) data={experience:[]};
    else if(req.method!=='GET') {status=404;message='Unexpected mock mutation';}
  }catch(error){errors.push(error.stack);status=500;message=error.message;}
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify({success:status===200,data,message}));
});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));
const target='http://127.0.0.1:'+mock.address().port,port=5195,origin='http://127.0.0.1:'+port;
let vite,chrome,ws;
const dir=await mkdtemp(path.join(tmpdir(),'staffroom-interview-fixture-')),sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 vite=await createServer({...baseConfig,configFile:false,server:{host:'127.0.0.1',port,strictPort:true,proxy:Object.fromEntries(['/api','/auth','/teachers','/health','/uploads'].map(k=>[k,{target,changeOrigin:true}]))}});
 await vite.listen();
 chrome=spawn(process.env.CHROME_EXE||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'--window-size=1360,920','about:blank'],{stdio:'ignore'});
 let debug;for(let i=0;i<60;i++){try{debug=(await readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];break}catch{await sleep(300)}}assert.ok(debug);
 const tabs=await(await fetch('http://127.0.0.1:'+debug+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
 let seq=0,pending=new Map();
 const cdp=(method,params={})=>new Promise((r,j)=>{let id=++seq;pending.set(id,{r,j});ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(pending.delete(id))j(Error(method+' timeout'))},20000).unref()});
 ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.method==='Runtime.exceptionThrown')console.log('Browser error:',JSON.stringify(m.params.exceptionDetails).slice(0,500));if(m.id&&pending.has(m.id)){let {r,j}=pending.get(m.id);pending.delete(m.id);m.error?j(Error(m.error.message)):r(m.result);}});
 await cdp('Page.enable');await cdp('Runtime.enable');
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.origin===${JSON.stringify(origin)}){if(location.pathname==='/school-dashboard'||location.pathname==='/teacher-dashboard'){const school=location.pathname==='/school-dashboard';sessionStorage.setItem('staffroom_token',school?'mock-school':'mock-teacher');sessionStorage.setItem('staffroom_user',JSON.stringify(school?${JSON.stringify(schoolUser)}:${JSON.stringify(teacher)}));}}`});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value};
 const until=async expression=>{for(let i=0;i<100;i++){try{if(await ev(expression))return;}catch{}await sleep(200)}throw Error('Missing UI '+expression+'; '+await ev("document.body?.innerText?.slice(0,1800)"));};
 const click=async(selector)=>{await until(`!!document.querySelector(${JSON.stringify(selector)})`);await ev(`document.querySelector(${JSON.stringify(selector)}).click()`);};
 const labelClick=async(text,selector='button')=>{const expression=`[...document.querySelectorAll(${JSON.stringify(selector)})].find(el=>el.textContent.trim()===${JSON.stringify(text)}&&!el.disabled)`;await until(`!!(${expression})`);await ev(`(${expression}).click()`);};
 const fill=async(selector,value)=>ev(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('field missing');const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 const nav=async p=>cdp('Page.navigate',{url:origin+p});
 const text=async t=>until(`document.body.innerText.includes(${JSON.stringify(t)})`);
 const schoolHome=async()=>{await nav('/school-dashboard');await until("!!document.querySelector('.school-interviews-section')");await text('Interviews & invitations');};
 const teacherHome=async()=>{await nav('/teacher-dashboard');await labelClick('Interviews','.td-nav-item');await text('My Interviews');};
 const openInterview=async(role)=>{const expr=`[...document.querySelectorAll('.td-interview-list-card')].find(el=>el.innerText.includes(${JSON.stringify(role)}))?.querySelector('button')`;await until(`!!(${expr})`);await ev(`(${expr}).click()`);await text('Interview Details');};
 await schoolHome();await text('Decline fixture');
 await labelClick('Teachers','.admin-sidebar-nav-item');await text('Find Teachers');await text('Teacher Fixture');
 await labelClick('View Profile');await until("!!document.querySelector('.school-teacher-invite-anchor button')");
 await click('.school-teacher-invite-anchor button');
 await until("[...document.querySelectorAll('.school-teacher-invite-choice')].some(b=>b.textContent.includes('Invite to Interview'))");
 await ev("[...document.querySelectorAll('.school-teacher-invite-choice')].find(b=>b.textContent.includes('Invite to Interview')).click()");
 await click('input[name="teacher-interview-opportunity"][value="job-fixture"]');
 await fill('.school-teacher-interview-form input[type=url]','https://meeting.example.invalid/fixture');
 await fill('.school-teacher-interview-form input[type=date]','2099-03-07');
 await fill('.school-teacher-interview-form input[type=time]','10:00');
 await fill('input[placeholder="Hiring contact name"]','School Contact Fixture');
 await fill('input[placeholder="hiring@school.com"]','contact@example.invalid');
 await click('.school-teacher-interview-submit');
 await until("!document.querySelector('.school-teacher-interview-form')");
 assert.ok(records.find(row=>row.interview_id==='direct-created'));
 console.log('PASS: school sends structured direct interview without application through real dashboard form');
 await teacherHome();await text('Science Teacher');await openInterview('Science Teacher');
 await labelClick('Accept Interview');
 await until("document.body.innerText.includes('Confirmed')");
 assert.deepEqual(actions.at(-1),['teacher','direct-created','accept']);
 await teacherHome();await openInterview('Science Teacher');await text('Confirmed');
 await labelClick('Request Reschedule');
 await until("!!document.querySelector('.td-interview-reschedule-modal')");
 await click('.td-interview-reschedule-option-check input');
 await click('.td-interview-reschedule-modal button[type=submit]');
 await until("document.body.innerText.includes('Awaiting approval')");
 assert.deepEqual(actions.at(-1),['teacher','direct-created','request_another_time']);
 await schoolHome();await text('Reschedule requested');await labelClick('Approve requested time');
 await until("document.querySelector('.school-interviews-section').innerText.includes('Confirmed')");
 assert.deepEqual(actions.at(-1),['school','direct-created','approve_reschedule']);
 await teacherHome();await openInterview('Science Teacher');await text('Confirmed');
 await schoolHome();
 const proposalCard = "[...document.querySelectorAll('.school-interviews-section article')].find(el=>el.innerText.includes('Science Teacher'))";
 await until(`!!(${proposalCard})`);
 await ev(`[...(${proposalCard}).querySelectorAll('button')].find(b=>b.textContent.includes('Propose another time')).click()`);
 await fill('.school-interviews-section form input[type=date]','2099-03-15');
 await fill('.school-interviews-section form input[type=time]','14:00');
 await labelClick('Send proposed time');
 await text('School proposed another time');
 assert.deepEqual(actions.at(-1),['school','direct-created','propose_time']);
 await teacherHome();await openInterview('Science Teacher');await labelClick('Accept Proposed Time');
 await until("document.querySelector('.td-interview-detail-status')?.textContent.includes('Confirmed') && !document.body.innerText.includes('Accept Proposed Time')");
 assert.deepEqual(actions.at(-1),['teacher','direct-created','accept_proposed_time']);
 await teacherHome();await openInterview('Science Teacher');await until("/2:00\\s*pm|14:00/i.test(document.body.innerText)");
 await schoolHome();await text('14:00');
 assert.equal(records.find(row=>row.interview_id==='direct-created').interview_time,'14:00');
 console.log('PASS: school proposes 14:00 WAT, teacher accepts the server-held time, both reload the new schedule');
 await teacherHome();await openInterview('Decline fixture');await labelClick('Decline');
 await until("document.body.innerText.includes('You declined this interview.')");
 assert.deepEqual(actions.at(-1),['teacher','direct-decline','decline']);
 await schoolHome();
 await ev("[...document.querySelectorAll('.school-interviews-section button')].find(b=>b.textContent.startsWith('Cancelled')).click()");
 await text('Decline fixture');await text('Declined');
 await teacherHome();await labelClick('Invitations','.td-nav-item');await text('Ordinary invitation');
 assert.equal(records.filter(row=>row.application_id===null).length,2);
 assert.ok(historyCalls.some(([role,page])=>role==='teacher'&&page===2));
 assert.ok(historyCalls.some(([role,page])=>role==='school'&&page===2));
 assert.deepEqual(errors,[]);
 console.log('PASS: accept, reschedule request, school approval, decline, reload and pagination across dashboards; ordinary invitation remains separate');
 unavailable=true;
 await teacherHome();await text('Synthetic history unavailable');
 assert.equal(await ev("document.querySelectorAll('.td-interview-list-card').length"),0);
 console.log('PASS: unavailable history reports an error instead of fabricating interviews');
} finally {
 if(ws)ws.close();if(chrome)chrome.kill();if(vite)await vite.close();await new Promise(r=>mock.close(r));
}
