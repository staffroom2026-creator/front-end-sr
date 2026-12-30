import assert from 'node:assert/strict';
import { isNetworkFailure, diagnoseConnection, reloadLatestApp } from '../src/services/networkDiagnostics.js';

const network = { code: 'ERR_NETWORK', message: 'Network Error' };
assert.equal(isNetworkFailure(network), true);
assert.equal(isNetworkFailure({ response:{status:401},message:'Network Error' }),false);
assert.equal(isNetworkFailure({message:'Invalid email or password'}),false);
let called=0;
assert.equal((await diagnoseConnection(network,{online:false,probe:()=>{called++;return true}})).state,'offline');
assert.equal(called,0);
assert.equal((await diagnoseConnection(network,{online:true,probe:async()=>true})).state,'reachable');
assert.equal((await diagnoseConnection(network,{online:true,probe:async()=>{throw Error('TLS/CORS')}})).state,'unreachable');
assert.equal(await diagnoseConnection({response:{status:401}}),null);
const deleted=[],unregistered=[];let url='';
await reloadLatestApp({serviceWorker:{getRegistrations:async()=>[{unregister:async()=>{unregistered.push(1)}}]},cacheStorage:{keys:async()=>['workbox-precache-site','staffroom-cache','unrelated'],delete:async k=>{deleted.push(k)}},location:{href:'https://staffroom.example/signin?role=school',replace:v=>{url=v},reload:()=>{throw Error('unexpected')}}});
assert.deepEqual(deleted,['workbox-precache-site','staffroom-cache']);assert.equal(unregistered.length,1);assert.equal(new URL(url).searchParams.get('role'),'school');assert.ok(new URL(url).searchParams.has('_sr_refresh'));
console.log('PASS: classify real network failures, distinguish offline/reachability, reset only app cache and preserve URL.');
