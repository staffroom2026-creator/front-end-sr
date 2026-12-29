import {createServer} from 'vite';
import baseConfig from '../vite.config.js';
import {createServer as http} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const output=path.join(process.cwd(),'..','staffroom_school_onboarding_test_results');
await mkdir(output,{recursive:true});
let state='search', identity='claimant', registerCalls=0, claims=0, creates=0, uploads=0;
const school={school_id:'SCHOOL-FIXTURE',school_name:'Fictional School Academy',school_type:'private',country:'Nigeria',state:'Edo',lga:'Benin City',address:'Synthetic road',claimed:false};
const created={school_id:'NEW-SCHOOL-FIXTURE',school_name:'Fictional New Academy',school_type:'private',country:'Nigeria',state:'Edo',lga:'Benin City',address:'Synthetic road',setup_completed:true};
const user=()=>({user_id:identity,full_name:'Fictional Representative',first_name:'Fictional',last_name:'Representative',email:identity+'@example.invalid',email_verified:true,phone:'123456789',role:state==='approved'?'school':'user',school_id:state==='approved'?(identity==='new'?created.school_id:school.school_id):null,school_onboarding:['search','pending'].includes(state)?{state,...(state==='pending'?{school_id:school.school_id,school_name:school.school_name,claim_id:'CLAIM-FIXTURE'}:{})}:null});
const profile=()=>state==='approved'?(identity==='new'?created:{...school,setup_completed:true}):null;
const mock=http(async(req,res)=>{
 const url=new URL(req.url,'http://localhost'),parts=[];for await(const p of req)parts.push(p);
 let body={};try{body=JSON.parse(Buffer.concat(parts).toString()||'{}');}catch{}
 let status=200,data={};
 if(url.pathname==='/api/auth/register_sch'){assert.equal(body.school_onboarding,'search_first');assert.equal(body.first_name,'Fictional');assert.equal(body.last_name,'Representative');registerCalls++;status=201;}
 else if(url.pathname==='/api/auth/login'){identity=body.email.split('@')[0];data={user:user(),token:'mock-onboarding',setup_completed:state==='approved'||state==='revoked',onboarding_required:['search','pending'].includes(state)};}
 else if(url.pathname==='/api/profiles/me')data={user:user(),profile:profile(),school_profile:profile()};
 else if(url.pathname==='/api/schools'&&req.method==='GET'){assert.equal(state,'search');data={schools:identity==='claimant'?[school]:[]};}
 else if(url.pathname==='/api/schools/SCHOOL-FIXTURE/claim'){assert.equal(body.administrator_role,'Principal');claims++;state='pending';status=202;data={claim_status:'pending',claim_id:'CLAIM-FIXTURE',school_id:school.school_id,school_name:school.school_name};}
 else if(url.pathname==='/api/schools'&&req.method==='POST'){assert.equal(body.school_name,created.school_name);assert.equal(body.administrator_role,'Principal');creates++;state='approved';status=201;data={user:user(),school_profile:created,setup_completed:true};}
 else if(url.pathname==='/api/profiles/upload-logo'){assert.equal(creates,1);uploads++;if(uploads===1)status=500;else data={logo_url:'/fixture.png'};}
 else if(url.pathname.startsWith('/api/')) status=404;
 res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({success:status<400,data,message:status===500?'Mock upload failure':'Mock'}));
});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));
const target='http://127.0.0.1:'+mock.address().port,port=5189;
const dir=await mkdtemp(path.join(tmpdir(),'sr-school-onboarding-chrome-'));const sleep=ms=>new Promise(r=>setTimeout(r,ms));let vite,chrome,ws;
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
 const ev=async e=>{const r=await cdp('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const snap=async n=>{const r=await cdp('Page.captureScreenshot',{format:'png'});await writeFile(path.join(output,n),Buffer.from(r.data,'base64'));};
 const until=async e=>{for(let i=0;i<100;i++){try{if(await ev(e))return;}catch{}await sleep(300);}console.log(await ev("document.body.innerText.slice(0,1200)"));await snap('failure.png');throw Error(e);};
 const click=async t=>ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim().includes("+JSON.stringify(t)+"))?.click()");
 const fill=async(label,value,index=0)=>ev("(()=>{const els=[...document.querySelectorAll('label')].filter(l=>l.textContent.trim().startsWith("+JSON.stringify(label)+"));const el=els["+index+"]?.querySelector('input,textarea');if(!el)throw Error('field missing');const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()");
 const nav=async p=>cdp('Page.navigate',{url:'http://127.0.0.1:'+port+p});

 const field=async(selector,value)=>ev("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");if(!el)throw Error('Missing field '+ "+JSON.stringify(selector)+");const p=el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()");
 const label=async(prefix,value)=>ev("(()=>{const el=[...document.querySelectorAll('label')].find(l=>l.textContent.trim().startsWith("+JSON.stringify(prefix)+"))?.querySelector('input,select');if(!el)throw Error('Missing field');const p=el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()");
 const login=async(email)=>{await nav('/signin');await until("!!document.querySelector('#signin-email')");await field('#signin-email',email);await field('#signin-password','Synthetic!Password9');await ev("document.querySelector('#signin-submit-btn').click()");};
 const clear=async()=>ev("sessionStorage.clear();localStorage.clear()");
 await nav('/signup?role=school');await until("!!document.querySelector('input[name=firstName]')");
 for(const [key,value] of Object.entries({firstName:'Fictional',lastName:'Representative',email:'claimant@example.invalid',phone:'123456789',password:'Synthetic!Password9',confirmPassword:'Synthetic!Password9'}))await field('input[name='+key+']',value);
 await ev("document.querySelector('#signup-terms').click();document.querySelector('#signup-submit-btn').click()");
 await until("location.pathname==='/verify-email'");assert.equal(registerCalls,1);console.log('PASS: personal signup sends search-first intent and navigates to verification');
 await login('claimant@example.invalid');await until("location.pathname==='/sch-info'&&document.body.innerText.includes('Set up your school')");
 await field('#school-search','Fictional');await until("document.body.innerText.includes('Fictional School Academy')");await snap('school-directory.png');
 await click('Fictional School Academy');await until("document.body.innerText.includes('Not yet claimed')");await click('Claim this school');
 await until("document.body.innerText.includes('Confirm your role')");await ev("document.querySelector('input[value=Principal]').click()");await click('Continue');
 await until("document.body.innerText.includes('School access pending')");assert.equal(claims,1);await snap('pending-claim.png');
 await cdp('Page.reload');await until("document.body.innerText.includes('School access pending')");assert.equal(claims,1);
 await clear();await login('claimant@example.invalid');await until("document.body.innerText.includes('School access pending')");assert.equal(claims,1);
 state='approved';await cdp('Page.reload');await until("location.pathname==='/school-dashboard'");console.log('PASS: claim receipt reload and fresh login; approval routes to same school dashboard');
 state='revoked';await nav('/sch-info');await until("location.pathname==='/account'");console.log('PASS: revoked user cannot return to school setup');
 await clear();state='search';await login('new@example.invalid');await until("location.pathname==='/sch-info'&&!!document.querySelector('#school-search')");
 await field('#school-search','Fictional New Academy');await until("document.body.innerText.includes('No matching schools found')");await click("Can't find your school?");
 await until("document.body.innerText.includes('School type')");
 await label('State','Edo');await label('City','Benin City');await label('Address','Synthetic road');await label('School type','private');await label('School phone','123456789');
 await ev("(()=>{const input=document.querySelector('input[type=file]');const dt=new DataTransfer();dt.items.add(new File(['synthetic logo'],'fixture.png',{type:'image/png'}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()");
 await click('Continue');await until("document.body.innerText.includes('Confirm your role')");await ev("document.querySelector('input[value=Principal]').click()");await click('Continue');
 await until("document.body.innerText.includes('Your school has been saved')");assert.equal(creates,1);assert.equal(uploads,1);await snap('logo-retry.png');
 await click('Retry logo');await until("location.pathname==='/sch-info/complete'");assert.equal(creates,1);assert.equal(uploads,2);await snap('school-complete.png');
 console.log('PASS: new institution is committed before upload, logo retry does not duplicate school');
 console.log('Screenshots: '+output);
}finally{if(ws)ws.close();if(chrome)chrome.kill();if(vite)await vite.close();await new Promise(r=>mock.close(r));}
