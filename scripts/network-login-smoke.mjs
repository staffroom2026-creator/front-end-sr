import { createServer } from 'vite';
import baseConfig from '../vite.config.js';
import { createServer as http } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
let stale = false;
const mock=http(async(req,res)=>{for await(const _ of req){};if(req.url==='/staffroom-release.json'){
  res.writeHead(200,{'Content-Type':'application/json'});
  res.end(JSON.stringify({release: stale?'old-build-marker':JSON.parse(baseConfig.define['import.meta.env.VITE_STAFFROOM_RELEASE'])}));return;
 }const health=req.url==='/health';res.writeHead(health?200:401,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(health?{success:true,data:{service:'StaffRoom API'}}:{success:false,message:'Invalid email or password'}));});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));
const target='http://127.0.0.1:'+mock.address().port,port=5194;
let vite,chrome,ws;const dir=await mkdtemp(path.join(tmpdir(),'staffroom-login-network-'));const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 vite=await createServer({...baseConfig,configFile:false,server:{host:'127.0.0.1',port,strictPort:true,proxy:Object.fromEntries(['/api','/auth','/health','/uploads','/staffroom-release.json'].map(k=>[k,{target,changeOrigin:true}]))}});
 await vite.listen();
 chrome=spawn(process.env.CHROME_EXE||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
 let debug;for(let i=0;i<50;i++){try{debug=(await readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];break}catch{await sleep(300)}}assert.ok(debug);
 let tabs=await(await fetch('http://127.0.0.1:'+debug+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});
 let seq=0,pending=new Map();
 const cdp=(method,params={})=>new Promise((r,j)=>{let id=++seq;pending.set(id,{r,j});ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(pending.delete(id))j(Error(method+' timeout'))},20000).unref()});
 ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.id&&pending.has(m.id)){let {r,j}=pending.get(m.id);pending.delete(m.id);m.error?j(Error(m.error.message)):r(m.result);}else if(m.method==='Fetch.requestPaused'){cdp('Fetch.failRequest',{requestId:m.params.requestId,errorReason:'ConnectionReset'}).catch(console.error);}});
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Fetch.enable',{patterns:[{urlPattern:'*/api/auth/login',requestStage:'Request'}]});
 const ev=async e=>{const r=await cdp('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value};
 const until=async e=>{for(let i=0;i<100;i++){try{if(await ev(e))return}catch{}await sleep(200)}throw Error('Missing expected UI: '+e+'; '+await ev("document.body?.innerText?.slice(0,400)"))};
 const fill=async(selector,value)=>ev("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()");
 const submit=async()=>{await fill('#signin-email','fictional@example.invalid');await fill('#signin-password','Never-A-Real-Password');await ev("document.querySelector('#signin-submit-btn').click()");};
 await cdp('Page.navigate',{url:'http://127.0.0.1:'+port+'/signin'});await until("!!document.querySelector('#signin-email')");await submit();
 await until("document.body.innerText.includes('Staffroom is reachable')&&document.body.innerText.includes('Reload latest app')");assert.equal(await ev("document.body.innerText.includes('Network Error')"),false);
 await cdp('Fetch.disable');
 await ev("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Reload latest app')).click()");
 await until("location.search.includes('_sr_refresh=')&&!!document.querySelector('#signin-email')");await submit();
 await until("document.body.innerText.includes('Invalid email or password')");
 assert.equal(await ev("document.body.innerText.includes('Reload latest app')"),false);
 await cdp('Fetch.enable',{patterns:[{urlPattern:'*/api/auth/register*',requestStage:'Request'}]});
 for(const role of ['teacher','school']){
  await cdp('Page.navigate',{url:'http://127.0.0.1:'+port+'/signup?role='+role});
  await until("!!document.querySelector('#signup-firstname')");
  for(const [key,value] of Object.entries({firstname:'Demo',lastname:'Fixture',email:'fictional@example.invalid',phone:'08000000000',password:'Fake-Sr-Test9!', 'confirm-password':'Fake-Sr-Test9!'}))await fill('#signup-'+key,value);
  await ev("document.querySelector('#signup-terms').click()");
  await ev("document.querySelector('#signup-submit-btn').click()");
  await until("document.body.innerText.includes('could not confirm your registration')&&document.body.innerText.includes('Reload latest app')");
  assert.equal(await ev("document.querySelector('#signup-firstname').value"),'Demo');
 }
 await cdp('Fetch.disable');
 stale = true;
 await ev("window.dispatchEvent(new Event('focus'))");
 await until("document.body.innerText.includes('newer version') && document.querySelector('#signup-submit-btn').disabled");
 assert.equal(await ev("document.querySelector('#signup-firstname').value"),'Demo');
 await cdp('Page.navigate',{url:'http://127.0.0.1:'+port+'/signin'});
 await until("document.body.innerText.includes('newer version') && document.querySelector('#signin-submit-btn').disabled");
 console.log('PASS: blocked stale login/signup, no automatic replay, recovery on both signup forms.');
 console.log('PASS: real browser interrupted login shows reachability-specific recovery, reloads latest app, and preserves ordinary credential errors.');
}finally{if(ws)ws.close();if(chrome)chrome.kill();if(vite)await vite.close();await new Promise(r=>mock.close(r));}
