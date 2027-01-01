import { createServer } from 'vite';
import baseConfig from '../vite.config.js';

import { createServer as createHttpServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const output = path.join(root, '..', 'staffroom_identity_test_results');
await mkdir(output, { recursive: true });
const fixturePath = path.join(root, '__sr_identity_fixture.html');
const fixtureModulePath = path.join(root, '__sr_identity_fixture.jsx');
const chromeDir = await mkdtemp(path.join(tmpdir(), 'sr-identity-chrome-'));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const person = { user_id: 'synthetic-user', role: 'user', roles: ['user'], school_id: null, full_name: 'Synthetic User', email: 'person@example.invalid', phone: '12345' };
let member = { user_id: 'synthetic-creator', full_name: 'School Creator', email: 'creator@example.invalid' };
let saved = null;
const mock = createHttpServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const parts = [];
  for await (const item of req) parts.push(item);
  let body = {};
  if (parts.length) try { body = JSON.parse(Buffer.concat(parts).toString()); } catch {}
  let data = {};
  let status = 200;
  if (url.pathname === '/api/profiles/me') data = { user: person, profile: null };
  else if (url.pathname === '/api/account/profile') {
    if (req.method === 'PUT') { saved = body; Object.assign(person, body); }
    data = { user: person };
  } else if (url.pathname === '/api/internal-admin/schools/synthetic-school/membership') {
    if (req.method === 'DELETE') { assert.equal(body.user_id, member.user_id); member = null; }
    if (req.method === 'POST') { member = { user_id: 'synthetic-replacement', full_name: 'Replacement User', email: body.email }; }
    data = { member };
  } else { status = 404; data = { message: 'Mock endpoint only' }; }
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ success: status === 200, data }));
});
await new Promise((resolve) => mock.listen(0, '127.0.0.1', resolve));
const target = 'http://127.0.0.1:' + mock.address().port;
let vite, chrome, ws, fixtureCreated = false, moduleCreated = false;
try {
  await writeFile(fixturePath, '<!doctype html><html><head><meta charset="UTF-8"></head><body><div id="root"></div><script type="module" src="/__sr_identity_fixture.jsx"></script></body></html>', { flag: 'wx' });
  fixtureCreated = true;
  await writeFile(fixtureModulePath, 'import React from "react"; import { createRoot } from "react-dom/client"; import "./src/index.css"; import SchoolMembershipPanel from "./src/components/SchoolMembershipPanel.jsx"; createRoot(document.getElementById("root")).render(<main style={{maxWidth:760,margin:"40px auto",padding:20,background:"#FAF9F6"}}><SchoolMembershipPanel schoolId="synthetic-school" /></main>);', { flag: 'wx' });
  moduleCreated = true;
  vite = await createServer({ ...baseConfig, configFile: false, server: { host: '127.0.0.1', port: 5186, strictPort: true, proxy: Object.fromEntries(['/api','/auth','/teachers','/uploads','/health'].map(p => [p,{target,changeOrigin:true}])) } });
  await vite.listen();
  const executable = process.env.CHROME_EXE || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  chrome = spawn(executable, ['--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+chromeDir,'--window-size=1250,850','about:blank'], { stdio:'ignore' });
  let port;
  for(let i=0;i<60;i++){try{port=(await readFile(path.join(chromeDir,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(500);}}
  assert.ok(port, 'Chrome debugging port is available');
  const tabs = await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws = new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ws.addEventListener('open',res,{once:true});ws.addEventListener('error',rej,{once:true});});
  let id=0;const pending=new Map();
  ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.method==='Runtime.exceptionThrown')console.log('Browser error:',JSON.stringify(m.params.exceptionDetails).slice(0,1200));if(m.id&&pending.has(m.id)){const {res,rej}=pending.get(m.id);pending.delete(m.id);m.error?rej(new Error(m.error.message)):res(m.result);}});
  const cdp=(method,params={})=>new Promise((res,rej)=>{const request=++id;pending.set(request,{res,rej});ws.send(JSON.stringify({id:request,method,params}));setTimeout(()=>{if(pending.delete(request))rej(new Error(method+' timeout'));},20000).unref();});
  await cdp('Page.enable');await cdp('Runtime.enable');
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.origin==='http://127.0.0.1:5186'){sessionStorage.setItem('staffroom_token','synthetic-token');sessionStorage.setItem('staffroom_user',JSON.stringify({user_id:'synthetic-user',role:'school',school_id:'synthetic-school',setup_completed:true}));}`});
  const evaluate=async(expression)=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.text);return r.result.value;};
  const until=async(expression)=>{for(let i=0;i<160;i++){if(await evaluate(expression))return;await sleep(300);}console.log('Page status:',await evaluate('JSON.stringify({path:location.pathname,text:document.body.innerText.slice(0,1500)})'));await snap('failure.png');throw new Error('Timed out: '+expression);};
  const snap=async(name)=>{const result=await cdp('Page.captureScreenshot',{format:'png'});await writeFile(path.join(output,name),Buffer.from(result.data,'base64'));};
  const click=async(text)=>evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===${JSON.stringify(text)})?.click()`);
  const fill=async(selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await cdp('Page.navigate',{url:'http://127.0.0.1:5186/school-dashboard'});
  await until("location.pathname==='/account' && document.body.innerText.includes('My account') && !!document.querySelector('input[type=tel]')");
  assert.equal(await evaluate('document.querySelector("input[type=email]").value'),'person@example.invalid');
  await fill('input[type=tel]','98765');await click('Save personal profile');
  await until("document.body.innerText.includes('Personal profile saved.')");
  assert.equal(saved.phone,'98765');await snap('personal-account.png');
  console.log('PASS: previously authorized school session redirects to personal account after revocation; personal profile saves.');
  await cdp('Page.navigate',{url:'http://127.0.0.1:5186/__sr_identity_fixture.html'});
  await until("document.body.innerText.includes('creator@example.invalid')");
  await snap('school-admin-assigned.png');
  await click('Remove access');await until("document.body.innerText.includes('Confirm removal')");await click('Confirm removal');
  await until("document.body.innerText.includes('No administrator assigned')");
  assert.equal(member,null);await snap('school-admin-unassigned.png');
  await fill('#school-admin-email','replacement@example.invalid');await click('Assign access');
  await until("document.body.innerText.includes('replacement@example.invalid')");
  assert.equal(member.email,'replacement@example.invalid');await snap('school-admin-reassigned.png');
  console.log('PASS: membership panel confirms removal, keeps school and supports assigning replacement via mocked API.');
  console.log('Screenshots: '+output);
} finally {
  if(ws)ws.close();if(chrome)chrome.kill();if(vite)await vite.close();
  await new Promise(resolve=>mock.close(resolve));
  if(fixtureCreated)await rm(fixturePath,{force:true});if(moduleCreated)await rm(fixtureModulePath,{force:true});
}
