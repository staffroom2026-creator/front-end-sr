import {createServer} from 'vite';
import baseConfig from '../vite.config.js';
import {createServer as http} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const output=path.join(process.cwd(),'..','staffroom_managed_test_results');
await mkdir(output,{recursive:true});
let created=null,published=null,active=false,short=false,reissue=false,challengeCalls=0;
let adminApi='denied',overviewCalls=0,canReadAdmins=false;
let rosterScenario='initial',rosterCalls=0;
let verificationPermissions={users:{view:true},schools:{view:true},jobs:{view:true},applications:{view:true},verification:{view:true}};
let supportPermissions={users:{view:true},schools:{view:true},applications:{view:true},reports:{view:true}};
let reversed=false,otpRequested=0,clientEvents=[],activationAccepted=false;
const operationsPermissions={users:{view:true},schools:{view:true},jobs:{view:true},applications:{view:true},reports:{view:true}};
const token='a'.repeat(64), school={school_id:'SCH-SYNTHETIC',school_name:'Fictional Cedar School',state:'Edo',lga:'Benin',email:'school@example.invalid',registered:0,admin_status:'active'};
const permissions={schools:{view:true,create:true,edit:true},jobs:{view:true,create:true,approve:true},guest_access:{view:true,create:true,edit:true}};
const pendingJob={job_id:'REVIEW-1',title:'Biology Teacher',school_name:school.school_name,status:'pending_review'};
const teacher={user_id:'TEACHER-1',full_name:'Test Teacher',email:'long.teacher.address@example.invalid',status:'suspended',primary_subject:'["Biology","Science"]',location:'Benin City'};
const mock=http(async(req,res)=>{
 const url=new URL(req.url,'http://localhost'),parts=[];for await(const p of req)parts.push(p);
 let body={};try{body=JSON.parse(Buffer.concat(parts).toString()||'{}');}catch{}
 let data={},status=200;
 if(url.pathname==='/api/internal-admin/me'){
   if(adminApi==='denied')status=403;
   else if(adminApi==='legacy')status=404;
   else if(adminApi==='operations')data={admin_role:'Operations Admin',permissions:operationsPermissions,is_super_admin:false};
   else if(adminApi==='verification')data={admin_role:'Verification Admin',permissions:verificationPermissions,is_super_admin:false};
   else if(adminApi==='support')data={admin_role:'Support Admin',permissions:supportPermissions,is_super_admin:false};
   else if(adminApi==='super')data={admin_role:'Super Admin',permissions:{...permissions,reports:{view:true},users:{view:true},admins:{view:true}},is_super_admin:true};
   else data={admin_role:'Recruitment Operations',permissions,is_super_admin:false};
 }
 else if(url.pathname==='/api/internal-admin/invitations/inspect'){assert.equal(body.token,token);data={email:'activation@example.invalid',admin_role:'Operations Admin'};}
 else if(url.pathname==='/api/internal-admin/invitations/accept'){assert.equal(body.token,token);assert.equal(body.temporary_password,'TemporaryFixture');assert.equal(body.password,'NewFixturePassword');activationAccepted=true;data={user_id:'synthetic-admin',email:'activation@example.invalid'};}
 else if(url.pathname==='/api/auth/login'){assert.equal(body.email,'activation@example.invalid');assert.equal(body.password,'NewFixturePassword');assert.ok(activationAccepted);data={token:'mock-admin',user:{user_id:'synthetic-admin',role:'police',full_name:'Synthetic Admin',email_verified:true},email_verified:true};}
 else if(url.pathname==='/api/internal-admin/process-observations'){clientEvents.push(...body.events);data={accepted:body.events.length};}
 else if(url.pathname==='/api/internal-admin/processes'){assert.ok(!url.searchParams.get('search')||url.searchParams.get('search')==='BAT-SYNTHETIC');data={items:[{process_id:'PRC-SYNTHETIC',action:'ManagedRecruitmentController@publish',actor_id:'synthetic-admin',batch_id:'BAT-SYNTHETIC',started_at:'2026-12-30 07:00:00',status:'completed',events:[{event_type:'started',created_at:'2026-12-30 07:00:00'},{event_type:'completed',created_at:'2026-12-30 07:00:01'}]}],total:1,last_page:1};}
 else if(url.pathname==='/api/internal-admin/audit-log')data={audit_log:[],pagination:{total:0,last_page:1}};
 else if(url.pathname==='/api/internal-admin/admins/invitations'){if(['super','legacy'].includes(adminApi))data={invitations:[],pagination:{total:0,last_page:1}};else status=403;}
 else if(url.pathname==='/api/internal-admin/roles')data={roles:[]};
 else if(url.pathname==='/api/internal-admin/reports')data={reports:[],pagination:{total:0,last_page:1}};
 else if(url.pathname==='/api/internal-admin/notifications')data={notifications:[]};
 else if(url.pathname==='/api/internal-admin/settings')data={settings:[]};
 else if(url.pathname==='/api/internal-admin/process-reversals/BAT-SYNTHETIC')data={batch_id:'BAT-SYNTHETIC',school_name:school.school_name,jobs:[{job_id:'JOB-1',title:'Maths Teacher',status:'open'}],applications:1,eligible:!reversed};
 else if(url.pathname==='/api/internal-admin/process-reversals/BAT-SYNTHETIC/challenge'){otpRequested++;data={challenge_id:'REV-SYNTHETIC',expires_in:300};}
 else if(url.pathname==='/api/internal-admin/process-reversals/BAT-SYNTHETIC/confirm'){assert.equal(body.challenge_id,'REV-SYNTHETIC');assert.equal(body.code,'123456');reversed=true;data={batch_id:'BAT-SYNTHETIC',reversed:true};}
 else if(url.pathname==='/api/internal-admin/overview'){
   overviewCalls++;
   const grant=adminApi==='verification'?verificationPermissions:adminApi==='support'?supportPermissions:adminApi==='operations'?operationsPermissions:{users:{view:true},schools:{view:true},jobs:{view:true},reports:{view:true},verification:{view:true}};
   if(!grant.users?.view&&adminApi!=='legacy')status=403;
   else {
     data={stats:{total_teachers:781}};
     if(grant.schools?.view)data.stats.total_schools=21;
     if(grant.jobs?.view){data.stats.active_jobs=24;data.stats.pending_reviews=1;data.pending_jobs=[pendingJob];data.job_summary={pending:1};}
     if(grant.verification?.view&&grant.schools?.view)data.quick_stats={verification_requests:2};
     if(grant.reports?.view)data.quick_stats={...data.quick_stats,new_reports:adminApi==='support'?0:3};
     if(['legacy','super'].includes(adminApi))data.recent_activity=[];
   }
 }
 else if(url.pathname==='/api/internal-admin/jobs/REVIEW-1')data=pendingJob;
 else if(url.pathname==='/api/internal-admin/admins'){
   if(canReadAdmins&&adminApi==='super'){
     rosterCalls++;
     if(rosterScenario==='error')status=500;
     else {
       const active=rosterScenario==='zero'?0:rosterScenario==='many'?12:rosterScenario==='activated'?3:2;
       const pending=rosterScenario==='initial'||rosterScenario==='many'?1:0;
       const suspended=rosterScenario==='suspended'||rosterScenario==='many'?1:0;
       const make=(kind,n)=>({record_type:kind==='pending'?'invitation':'admin',admin_id:kind+'-'+n,invitation_id:kind==='pending'?'invite-'+n:null,full_name:kind+' fixture '+n,email:kind+'-'+n+'@example.invalid',status:kind,admin_role:'Operations Admin'});
       const all=[...Array.from({length:pending},(_,i)=>make('pending',i)),...Array.from({length:active},(_,i)=>make('active',i)),...Array.from({length:suspended},(_,i)=>make('suspended',i))];
       const filter=url.searchParams.get('status')?.toLowerCase();const visible=filter?all.filter(row=>row.status===filter):all;
       const page=Math.max(1,Math.min(Number(url.searchParams.get('page')||1),Math.ceil(visible.length/10)||1));
       const roster=visible.slice((page-1)*10,page*10);
       data={summary:{total_admins:active+pending+suspended,active_admins:active,pending_invitations:pending,suspended_admins:suspended},roster,admins:roster.filter(r=>r.record_type==='admin'),invitations:roster.filter(r=>r.record_type==='invitation'),pagination:{current_page:page,per_page:10,total:visible.length,last_page:Math.ceil(visible.length/10)||1}};
     }
   }else if(canReadAdmins&&adminApi==='legacy')data={admins:[{admin_id:'ADMIN-1',full_name:'Test Administrator',status:'suspended'}]};
   else status=403;
 }
 else if(url.pathname==='/api/internal-admin/managed-schools'){if(req.method==='POST'){created=body;data=school;}else data={schools:created?[school]:[],total:created?1:0};}
 else if(url.pathname==='/api/internal-admin/job-batches'){published=body;data={batch_id:'BAT-SYNTHETIC',job_ids:['JOB-1','JOB-2'],delivery:'sent'};}
 else if(url.pathname==='/api/internal-admin/jobs')data={jobs:[],pagination:{total:0}};
 else if(url.pathname==='/api/internal-admin/schools')data={schools:[],pagination:{total:0}};
 else if(url.pathname==='/api/internal-admin/teachers')data={teachers:[teacher],pagination:{total:1,last_page:1}};
 else if(url.pathname==='/api/internal-admin/teachers/TEACHER-1')data={...teacher,role_title:'Science Teacher'};
 else if(url.pathname==='/api/internal-admin/teachers/TEACHER-1/applications')data={applications:[{application_id:'APP-1',job_title:pendingJob.title,school_name:school.school_name,application_status:'under_review'}]};
 else if(url.pathname==='/api/guest-school/challenge'){assert.equal(body.token,token);challengeCalls++;data={challenge_id:'OTP-TEST',expires_in:300};}
 else if(url.pathname==='/api/guest-school/verify'){assert.equal(body.code,'123456');active=true;data={expires_at:Math.floor(Date.now()/1000)+600};}
 else if(url.pathname==='/api/guest-school/vacancies'){if(!active)status=401;else data={school_name:school.school_name,expires_at:Math.floor(Date.now()/1000)+(short?2:600),total:2,jobs:[{job_id:'JOB-1',title:'Maths Teacher',location:'Benin',status:'published',applicant_count:1,description:'Fictional vacancy'},{job_id:'JOB-2',title:'Science Teacher',location:'Benin',status:'published',applicant_count:0}]};}
 else if(url.pathname==='/api/guest-school/vacancies/JOB-1/applicants'){data={job:{job_id:'JOB-1',title:'Maths Teacher'},applicants:[{application_id:'APP-1',teacher_name:'Fictional Applicant',status:'submitted',teacher_email:'applicant@example.invalid',role_title:'Maths Teacher'}],total:1,expires_at:Math.floor(Date.now()/1000)+600};}
 else if(url.pathname==='/api/guest-school/reissue'){assert.equal(body.token,token);reissue=true;}
 else if(url.pathname==='/api/guest-school/logout'){active=false;}
 else if(url.pathname.startsWith('/api/')){status=404;}
 const message=status===404?'Endpoint not found: internal-admin':status===401?'Session expired':'Mock';
 res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({success:status===200,data,message}));
});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));
const target='http://127.0.0.1:'+mock.address().port,port=5187;
const dir=await mkdtemp(path.join(tmpdir(),'sr-managed-chrome-'));const sleep=ms=>new Promise(r=>setTimeout(r,ms));let vite,chrome,ws;
try{
 vite=await createServer({...baseConfig,configFile:false,server:{host:'127.0.0.1',port,strictPort:true,proxy:Object.fromEntries(['/api','/auth','/teachers','/uploads','/health'].map(p=>[p,{target,changeOrigin:true}]))}});
 await vite.listen();
 chrome=spawn(process.env.CHROME_EXE||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'--window-size=1360,920','about:blank'],{stdio:'ignore'});
 let debug;for(let i=0;i<60;i++){try{debug=(await readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(500);}}
 assert.ok(debug);
 const tabs=await(await fetch('http://127.0.0.1:'+debug+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
 let id=0;const pending=new Map();ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.method==='Runtime.exceptionThrown')console.log('Browser error:',JSON.stringify(m.params.exceptionDetails).slice(0,500));if(m.id&&pending.has(m.id)){const {r,j}=pending.get(m.id);pending.delete(m.id);m.error?j(Error(m.error.message)):r(m.result);}});
 const cdp=(method,params={})=>new Promise((r,j)=>{let n=++id;pending.set(n,{r,j});ws.send(JSON.stringify({id:n,method,params}));setTimeout(()=>{if(pending.delete(n))j(Error(method+' timeout'));},20000).unref();});
 await cdp('Page.enable');await cdp('Runtime.enable');
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"if(location.origin==='http://127.0.0.1:5187'&&location.pathname==='/internal-admin-dashboard'){sessionStorage.setItem('staffroom_token','mock-admin');sessionStorage.setItem('staffroom_user',JSON.stringify({user_id:'synthetic-admin',role:'police',full_name:'Synthetic Admin'}));}"});
 const ev=async e=>{const r=await cdp('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
 const snap=async n=>{const r=await cdp('Page.captureScreenshot',{format:'png'});await writeFile(path.join(output,n),Buffer.from(r.data,'base64'));};
 const until=async e=>{for(let i=0;i<100;i++){try{if(await ev(e))return;}catch{}await sleep(300);}console.log(await ev("document.body.innerText.slice(0,1200)"));await snap('failure.png');throw Error(e);};
 const click=async t=>ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim().includes("+JSON.stringify(t)+"))?.click()");
 const fill=async(label,value,index=0)=>ev("(()=>{const els=[...document.querySelectorAll('label')].filter(l=>l.textContent.trim().startsWith("+JSON.stringify(label)+"));const el=els["+index+"]?.querySelector('input,textarea');if(!el)throw Error('field missing');const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()");
 const nav=async p=>cdp('Page.navigate',{url:'http://127.0.0.1:'+port+p});
 await nav('/internal-admin-dashboard');
 await until("document.body.innerText.includes('Try again')");
 assert.equal(overviewCalls,0,'A permissions denial must not trigger the legacy API');
 assert.equal(await ev("document.body.innerText.includes('Loading dashboard data')"),false);
 adminApi='legacy';
 await click('Try again');
 await until("document.body.innerText.includes('781') && document.querySelector('.internal-admin-nav')?.innerText.includes('Jobs')");
 assert.equal(await ev("document.querySelector('.internal-admin-nav').innerText.includes('Admin Management')"),false);
 assert.equal(await ev("document.body.innerText.includes('Managed Opportunities')"),false);
 assert.equal(await ev("document.body.innerText.includes('Endpoint not found')"),false);
 await click('Schools');
 await until("document.querySelector('main h1')?.textContent==='Schools'");
 await click('Teachers');
 await until("document.querySelector('main table')?.innerText.includes('Test Teacher')");
 await click('Suspended');
 await until("document.querySelector('[role=tab][aria-selected=true]')?.textContent==='Suspended'");
 await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:false});
 const checkWidth=async()=>assert.equal(await ev("[...document.querySelectorAll('main, main table, main section')].every(el=>el.scrollWidth<=el.clientWidth+1)"),true);
 await checkWidth();
 await click('View Profile');
 await until("document.querySelector('main')?.innerText.includes('Under Review')");
 await checkWidth();
 await click('Back to Teachers');
 await until("document.querySelector('[role=tab][aria-selected=true]')?.textContent==='Suspended'");
 await cdp('Emulation.clearDeviceMetricsOverride');
 console.log('PASS: responsive teacher list, profile, applications and return to filtered teachers');
 await click('Dashboard');
 await until("document.querySelector('.ia-overview h1')?.textContent==='Overview'");
 console.log('PASS: Schools and Dashboard sidebar buttons open their original screens');
 await until("document.querySelector('.ia-queue')?.innerText.includes('Biology Teacher')");
 await ev("document.querySelector('.ia-queue td button').click()");
 await until("document.body.innerText.includes('Review Job Posting')");
 await ev("document.querySelector('.internal-admin-review-back').click()");
 await until("!!document.querySelector('.ia-queue')");
 await click('View All');
 await until("document.querySelector('[role=tab][aria-selected=true]')?.textContent==='Pending Review'");
 console.log('PASS: overview review queue, job details, back and pending job filter');
 canReadAdmins=true;
 await nav('/internal-admin-dashboard');
 await until("document.body.innerText.includes('Admin Management')");
 await click('Admin Management');
 await until("document.body.innerText.includes('Test Administrator')");
 assert.equal(await ev("document.querySelector('.internal-admin-admin-actions').innerText.trim()"),'View');
 assert.equal(await ev("document.body.innerText.includes('Add Admin')"),false);
 console.log('PASS: admin access denial, retry, legacy overview and module permissions');
 adminApi='verification';
 await nav('/internal-admin-dashboard');
 await until("document.querySelector('.ia-overview')?.innerText.includes('781')");
 const sidebarLabels=()=>ev("[...document.querySelectorAll('.internal-admin-nav button')].map(b=>b.textContent.trim())");
 assert.deepEqual(await sidebarLabels(),['Overview','Schools','Teachers','Jobs','Notifications']);
 assert.equal(await ev("document.querySelector('.ia-overview').textContent.includes('Verification req.')"),true);
 assert.equal(await ev("document.querySelector('.ia-overview').textContent.includes('New reports')"),false);
 assert.equal(await ev("document.querySelector('.ia-overview').innerText.includes('Recent Activity')"),false);
 await click('Teachers');
 await until("document.querySelector('main table')?.innerText.includes('Test Teacher')");
 await click('View Profile');
 await until("document.querySelector('main')?.innerText.includes('Under Review')");
 assert.equal(await ev("document.querySelector('.internal-admin-nav [aria-current]')?.textContent"),'Teachers');
 verificationPermissions={schools:{view:true},verification:{view:true}};
 await ev("window.dispatchEvent(new Event('focus'))");
 await until("document.querySelector('main h1')?.textContent==='Schools'");
 assert.deepEqual(await sidebarLabels(),['Schools']);
 await ev("history.back()");
 await until("history.state?.usr?.dashboardTab?.activeTab==='teachers' && !history.state.usr.dashboardDetail");
 assert.equal(await ev("document.querySelector('main h1')?.textContent"),'Schools');
 await ev("history.forward()");
 await until("!!history.state?.usr?.dashboardDetail");
 assert.equal(await ev("document.querySelector('main h1')?.textContent"),'Schools');
 console.log('PASS: Verification Admin overview, sidebar permissions and revoked profile access');
 adminApi='support';
 // Simulate a new session without restoring the previous admin's teacher profile.
 await ev("history.replaceState(null,'')");
 await nav('/internal-admin-dashboard');
 await until("document.querySelector('.ia-overview')?.innerText.includes('781')");
 assert.deepEqual(await sidebarLabels(),['Overview','Schools','Teachers','Reports','Notifications','Audit Log']);
 assert.equal(await ev("!!document.querySelector('.ia-overview table')"),false);
 assert.equal(await ev("document.querySelector('.ia-overview').innerText.includes('Active Jobs')"),false);
 assert.equal(await ev("document.querySelector('.ia-overview').innerText.includes('Job Status Summary')"),false);
 assert.equal(await ev("document.querySelector('.ia-overview').textContent.includes('New reports')"),true);
 assert.equal(await ev("Array.from(document.querySelectorAll('.ia-quick-stats .ia-box')).find(el=>el.textContent.includes('New reports'))?.querySelector('strong')?.textContent"),'0','Authorized real zero stays visible');
 assert.equal(await ev("document.querySelector('.ia-overview').innerText.includes('Recent Activity')"),false);
 await click('Reports');
 await until("document.querySelector('main')?.innerText.includes('Reports & Moderation')");
 await click('Audit Log');
 await until("document.querySelector('main')?.innerText.includes('Process activity')");
 supportPermissions={users:{view:true},jobs:{view:true},settings:{view:true}};
 await ev("window.dispatchEvent(new Event('focus'))");
 await until("document.querySelector('.ia-overview table')?.innerText.includes('Biology Teacher')");
 assert.deepEqual(await sidebarLabels(),['Overview','Teachers','Jobs','Notifications','Settings']);
 await ev("history.back()");
 await until("history.state?.usr?.dashboardTab?.activeTab==='reports'");
 assert.equal(await ev("document.querySelector('main h1')?.textContent"),'Overview');
 await click('Teachers');
 await until("document.querySelector('main table')?.innerText.includes('Test Teacher')");
 await click('View Profile');
 await until("document.querySelector('main')?.innerText.includes('Professional Information')");
 assert.equal(await ev("!!document.querySelector('.ia-teacher-applications')"),false);
 supportPermissions={reports:{view:true}};
 await ev("window.dispatchEvent(new Event('focus'))");
 await until("document.querySelector('main')?.innerText.includes('Reports & Moderation')");
 assert.deepEqual(await sidebarLabels(),['Reports','Audit Log']);
 assert.equal(await ev("!!document.querySelector('.ia-notifications')"),false);
 console.log('PASS: Support Admin overview, sidebar, history and permission changes');
 adminApi='operations';await ev("history.replaceState(null,'')");await nav('/internal-admin-dashboard');
 await until("document.querySelector('.ia-overview')?.innerText.includes('781')");
 assert.deepEqual(await sidebarLabels(),['Overview','Schools','Teachers','Reports','Notifications','Audit Log']);
 assert.equal(await ev("document.querySelector('.ia-overview').innerText.includes('Active Jobs')"),true);
 assert.equal(await ev("document.querySelector('.ia-overview').textContent.includes('Verification req.')"),false);
 assert.equal(await ev("document.querySelector('.ia-overview').innerText.includes('Recent Activity')"),false);
 await snap('operations-overview.png');
 await nav('/internal-admin/activate#'+token);await until("document.querySelector('#activation-email')?.value==='activation@example.invalid'");
 await ev("document.querySelector('#temporary_password').value='TemporaryFixture';document.querySelector('#password').value='NewFixturePassword';");
 await click('Activate Your Account');await until("location.pathname==='/internal-admin-dashboard' && document.querySelector('.ia-activation-welcome')?.innerText.includes('Operations Admin')");
 assert.equal(activationAccepted,true);await snap('activation-welcome.png');console.log('PASS: Operations Admin actual UI, activation and correct role welcome');
 adminApi='modern';
 await nav('/internal-admin-dashboard');await until("document.body.innerText.includes('Managed Opportunities')");
 assert.equal(await ev("document.querySelector('.internal-admin-nav').innerText.includes('Admin Management')"),false);
 assert.equal(await ev("document.querySelector('.internal-admin-nav').innerText.includes('Process Reversal')"),false);
 await click('Managed Opportunities');await until("document.body.innerText.includes('Select an existing school')");
 await click('Create school');await until("document.body.innerText.includes('Create independent school')");
 await fill('School name','Fictional Cedar School');await fill('Authorized school email','school@example.invalid');await fill('State','Edo');await fill('City / LGA','Benin');await fill('Institutional address','Synthetic location');
 await ev("[...document.querySelectorAll('label')].find(l=>l.textContent.includes('confirmed the school')).querySelector('input').click()");
 await snap('create-school.png');await click('Save school');await until("document.body.innerText.includes('Selected school: Fictional Cedar School')");
 assert.equal(created.school_name,'Fictional Cedar School');
 assert.equal(await ev("[...document.querySelectorAll('h2')].find(h=>h.textContent.includes('Selected school: Fictional Cedar School')).parentElement.innerText.includes('SCH-SYNTHETIC')"),false,'Selected school card does not expose internal school ID');
 assert.equal(await ev("[...document.querySelectorAll('label')].find(l=>l.textContent.includes('authorized contact for school')).querySelector('input').checked"),true,'Newly created school retains explicitly confirmed contact');
 await ev("[...document.querySelectorAll('label')].find(l=>l.textContent.includes('authorized contact for school')).querySelector('input').click()");
 await fill('Vacancy title','Maths Teacher');await fill('Subject / role','Maths');await fill('Location','Benin');await fill('Application deadline','2027-01-30');await fill('Job description','Synthetic Maths opening');
 await click('Add another vacancy');await fill('Vacancy title','Science Teacher',1);await fill('Subject / role','Science',1);await fill('Location','Benin',1);await fill('Application deadline','2027-01-30',1);await fill('Job description','Synthetic Science opening',1);
 await snap('batch-draft.png');await click('Review batch');await until("document.body.innerText.includes('Review & publish')");assert.equal(await ev("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Publish & send access')).disabled"),true,'Contact confirmation gates publication, not review');assert.equal(published,null);await ev("document.querySelector('#managed-review-contact').click()");await click('Publish & send access');await until("document.body.innerText.includes('BAT-SYNTHETIC')");
 assert.equal(published.jobs.length,2);assert.equal(published.school_id,school.school_id);await snap('batch-published.png');
 console.log('PASS: actual admin route, permission-filtered navigation, school creation and two-vacancy batch');
 await until("localStorage.getItem('staffroom_process_observations_synthetic-admin')==='[]'");
 assert.ok(clientEvents.some(e=>e.state==='client_started'));
 assert.ok(clientEvents.some(e=>e.state==='client_submitted'));
 console.log('PASS: browser draft observation lifecycle synced, no vacancy data included');
 adminApi='super';await nav('/internal-admin-dashboard');await until("document.querySelector('.internal-admin-nav')?.innerText.includes('Process Reversal')");
 await click('Admin Management');await until("document.querySelector('.internal-admin-admin-stat-card strong')?.textContent==='3'");
 const cards=()=>ev("[...document.querySelectorAll('.internal-admin-admin-stat-card')].map(e=>[e.querySelector('.internal-admin-admin-stat-header span').textContent,e.querySelector('strong').textContent])");
 assert.deepEqual(await cards(),[['Total Admins','3'],['Active Admins','2'],['Pending Invitations','1'],['Suspended Admins','0']]);
 await snap('admin-roster-counts.png');
 const beforeFocus=rosterCalls;rosterScenario='activated';await ev("window.dispatchEvent(new Event('focus'))");
 await until("document.querySelectorAll('.internal-admin-admin-stat-card strong')[1]?.textContent==='3'");
 assert.ok(rosterCalls>beforeFocus);assert.deepEqual(await cards(),[['Total Admins','3'],['Active Admins','3'],['Pending Invitations','0'],['Suspended Admins','0']]);
 assert.equal(await ev("Array.from(document.querySelectorAll('.internal-admin-admin-chip')).find(e=>e.textContent.includes('Pending Invitations')).textContent.trim()"),'Pending Invitations (0)');
 rosterScenario='suspended';await ev("window.dispatchEvent(new Event('focus'))");await until("document.querySelectorAll('.internal-admin-admin-stat-card strong')[3]?.textContent==='1'");
 assert.deepEqual(await cards(),[['Total Admins','3'],['Active Admins','2'],['Pending Invitations','0'],['Suspended Admins','1']]);
 rosterScenario='many';await ev("window.dispatchEvent(new Event('focus'))");await until("document.querySelector('.internal-admin-admin-stat-card strong')?.textContent==='14'");
 const manyCards=await cards();
 await ev("document.querySelector('.internal-admin-admin-pagination button:last-child').click()");
 await until("document.querySelector('.internal-admin-admin-footer')?.textContent.includes('11–14 of 14')");
 assert.deepEqual(await cards(),manyCards);
 await click('Pending Invitations');await until("document.querySelector('.internal-admin-admin-footer')?.textContent.includes('1–1 of 1')");
 assert.deepEqual(await cards(),manyCards);
 await click('All Admins');await until("document.querySelector('.internal-admin-admin-footer')?.textContent.includes('1–10 of 14')");
 rosterScenario='zero';await ev("window.dispatchEvent(new Event('focus'))");await until("document.querySelector('.internal-admin-admin-stat-card strong')?.textContent==='0'");
 assert.deepEqual(await cards(),[['Total Admins','0'],['Active Admins','0'],['Pending Invitations','0'],['Suspended Admins','0']]);
 rosterScenario='error';await ev("window.dispatchEvent(new Event('focus'))");await until("document.querySelector('.internal-admin-admin-management-view')?.textContent.includes('Administrator totals unavailable')");
 assert.deepEqual(await cards(),[['Total Admins','—'],['Active Admins','—'],['Pending Invitations','—'],['Suspended Admins','—']]);
 rosterScenario='initial';await ev("window.dispatchEvent(new Event('focus'))");await until("document.querySelector('.internal-admin-admin-stat-card strong')?.textContent==='3'");
 console.log('PASS: actual roster cards 3/2/1/0, focus refresh after activation/suspension, global counts across page/filter, true zero and unavailable');
 await click('Audit Log');await until("document.body.innerText.includes('PRC-SYNTHETIC')");
 await ev("(()=>{const el=document.querySelector('[aria-label=\"Search all processes\"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'BAT-SYNTHETIC');el.dispatchEvent(new Event('input',{bubbles:true}));})()");await sleep(500);
 await snap('process-audit.png');
 await click('Process Reversal');await until("document.body.innerText.includes('Batch ID or process ID')");
 await fill('Batch ID or process ID','BAT-SYNTHETIC');await click('Find process');await until("document.body.innerText.includes('existing application')");
 await snap('process-reversal.png');await click('Reverse this batch');await until("document.body.innerText.includes('Verify batch reversal')");
 assert.equal(otpRequested,1);assert.equal(reversed,false);
 await snap('process-reversal-otp.png');await fill('Verification code','123456');await click('Confirm reversal');
 await until("document.body.innerText.includes('Batch successfully reversed')");assert.equal(reversed,true);
 console.log('PASS: audit and reversal UI, Super Admin gate, OTP modal and confirmed success');
 await nav('/school-access#'+token);await until("document.body.innerText.includes('Send verification code')");await nav('/school-access#'+token);await until("document.body.innerText.includes('Send verification code')");assert.equal(challengeCalls,0);await click('Send verification code');await until("document.body.innerText.includes('Verify & open vacancies')");assert.equal(challengeCalls,1);await snap('guest-otp.png');await fill('Verification code','123456');await click('Verify & open vacancies');await until("document.body.innerText.includes('Maths Teacher') && document.body.innerText.includes('Science Teacher')");await snap('guest-vacancies.png');
 await click('Maths Teacher');await until("document.body.innerText.includes('Fictional Applicant')");await snap('guest-applicants.png');await nav('/school-access');await until("document.body.innerText.includes('Science Teacher')");
 short=true;await nav('/school-access');await until("document.body.innerText.includes('Your secure session has expired')");assert.equal(await ev("document.body.innerText.includes('Fictional Applicant')"),false);await click('Request a new access link');await until("document.body.innerText.includes('Check your email')");assert.equal(reissue,true);await snap('guest-expired.png');
 console.log('PASS: guest OTP, vacancies, scoped applicants, refresh, expiry and reissue UI');
 console.log('Screenshots: '+output);
}finally{if(ws)ws.close();if(chrome)chrome.kill();if(vite)await vite.close();await new Promise(r=>mock.close(r));}
