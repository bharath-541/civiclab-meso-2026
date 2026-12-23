'use strict';
/* Integration harness: real Node HTTP server, actual client script executed in Node VM,
 * minimal DOM stand-in, actual N-API canvas rasterizer. No browser or human participants. */
const {spawn}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const {randomUUID,webcrypto}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),os=require('node:os');
const {createCanvas}=require('@napi-rs/canvas');
const ROOT=__dirname,E=path.join(ROOT,'evidence');fs.mkdirSync(E,{recursive:true});
const port=8093,base='http://127.0.0.1:'+port;
const script=fs.readFileSync(path.join(ROOT,'public/app.js'),'utf8'),html=fs.readFileSync(path.join(ROOT,'public/index.html'),'utf8');
class El{
 constructor(){this.textContent='';this.className='';this.dataset={};this.attrs={};this.children=[];this.hidden=false;this.disabled=false;this.value=0;this.classList={add:(x)=>{this.className+=' '+x}};}
 setAttribute(name,val){this.attrs[name]=String(val)}
 getAttribute(name){return this.attrs[name]}
 replaceChildren(...kids){this.children=kids}
 append(...kids){this.children.push(...kids)}
 click(){if(!this.disabled&&this.onclick)this.onclick()}
}
async function delay(ms){return new Promise(r=>setTimeout(r,ms))}
async function until(fn,ms=5000){const end=performance.now()+ms;while(performance.now()<end){if(fn())return;await delay(10)}throw Error('Timed out waiting for client state')}
let clients=[];const checks=[],timings=[];
function check(name,ok,detail=''){checks.push({test:name,status:ok?'PASS':'FAIL',detail:String(detail)});if(!ok)console.error('FAIL',name,detail);}
function timing(metric,trial,t0){timings.push({metric,trial,ms:+(performance.now()-t0).toFixed(3)})}
function makeClient(room){
 const els=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(x=>[x[1],new El()]));
 els.room.value='demo';const surface=createCanvas(1000,570),scene=els.scene;
 scene.getContext=(type)=>surface.getContext(type);
 const timers=[],events={};
 const doc={getElementById:k=>{if(!els[k])throw Error('missing '+k);return els[k];},createElement:()=>new El()};
 const context=vm.createContext({document:doc,window:{addEventListener:(event,cb)=>events[event]=cb},navigator:{sendBeacon:()=>true},crypto:webcrypto,fetch:(url,opts)=>fetch(base+url,opts),Blob,setInterval:(fn,ms)=>{const t=setInterval(fn,ms);timers.push(t);return t},console});
 vm.runInContext(script,context,{filename:'app.js'});
 const client={els,surface,room,context,stop:async()=>{for(const t of timers)clearInterval(t);await vm.runInContext("send('leave')",context);}};
 clients.push(client);return client;
}
async function join(c,room){await until(()=>c.els.connection.textContent==='Connected');c.els.room.value=room;c.els.join.click();await until(()=>c.els.connection.textContent==='Connected');c.room=room}
async function select(c,i){c.els.scenarios.children[i].click();await until(()=>c.els.scenarios.children[i].getAttribute('aria-current')==='step')}
const connected=c=>c.els['member-count'].textContent;
function shot(client,name){fs.writeFileSync(path.join(E,name),client.surface.toBuffer('image/png'))}
async function main(){
 const server=spawn(process.execPath,[path.join(ROOT,'server.js')],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','inherit']});
 try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',()=>reject(Error('Server exited')))});
 const http=await fetch(base);check('HTML served from local HTTP server',http.status===200&&(await http.text()).includes('CivicLab'));
 const a=makeClient('lab'),b=makeClient('lab');await join(a,'lab');await join(b,'lab');await until(()=>connected(a)==='2 connected'&&connected(b)==='2 connected');
 check('Two client contexts join shared room',true);shot(a,'road_scene.png');
 const correct=[0,1,0,0,0];
 for(let i=0;i<5;i++){
   await select(a,i);await until(()=>b.els.scenarios.children[i].getAttribute('aria-current')==='step');
   for(let branch=0;branch<2;branch++){
     a.els.restart.click();const t=performance.now();a.els.choices.children[branch?1-correct[i]:correct[i]].click();
     timing('choice_handler_and_canvas_redraw',i*2+branch+1,t);
     const expected=branch?'Consider this.':'Correct.',score=branch?'0 correct / 1 attempted':'1 correct / 1 attempted';
     check('Scenario '+(i+1)+': '+(branch?'alternative':'correct')+' feedback and score',!a.els.feedback.hidden&&a.els.feedback.textContent.startsWith(expected)&&a.els.score.textContent.includes(score),a.els.feedback.textContent);
   }
   check('Scenario '+(i+1)+': answer lock',a.els.choices.children.every(el=>el.disabled));
 }
 a.els.restart.click();
 for(let i=0;i<5;i++){await select(a,i);a.els.choices.children[correct[i]].click()}
 check('Five-scenario route completion',a.els.progress.value===5&&a.els.score.textContent.includes('5 correct / 5 attempted'));
 check('Individual score privacy',b.els.progress.value===0&&b.els.score.textContent.includes('0 attempted'));
 shot(a,'water_scene.png');
 a.els.restart.click();check('Reset clears individual progress',a.els.progress.value===0&&a.els.feedback.hidden);
 a.els.ready.click();await until(()=>b.els.readyCount?.textContent==='1 ready to discuss'||b.els['ready-count'].textContent==='1 ready to discuss');
 check('Peer readiness shared',true);
 await select(a,0);await until(()=>b.els['ready-count'].textContent==='0 ready to discuss');check('Scenario switch clears readiness',true);
 for(let i=0;i<20;i++){const next=(i+1)%5,t=performance.now();await select(a,next);await until(()=>b.els.scenarios.children[next].getAttribute('aria-current')==='step');timing('selection_to_peer_confirmation',i+1,t);}
 check('Twenty peer synchronization trials',timings.filter(t=>t.metric==='selection_to_peer_confirmation').length===20);
 const c=makeClient('isolated');await join(c,'isolated');await select(a,2);await until(()=>b.els.scenarios.children[2].getAttribute('aria-current')==='step');
 check('Independent room isolation',c.els.scenarios.children[0].getAttribute('aria-current')==='step'&&connected(c)==='1 connected');
 const req=async data=>fetch(base+'/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 check('Invalid scenario rejected',(await req({room:'lab',id:'tester',action:'select',scenario:99})).status===400);
 check('Invalid room identifier rejected',(await req({room:'../bad',id:'tester',action:'poll'})).status===400);
 const before=a.surface.toBuffer('image/png');a.els['rotate-right'].click();check('Camera rotation changes rasterized projection',!before.equals(a.surface.toBuffer('image/png')));
 const pixel=a.surface.getContext('2d').getImageData(500,300,1,1).data;check('Rasterized scene has opaque pixels',pixel[3]===255);
 await join(b,'isolated');await until(()=>connected(c)==='2 connected'&&connected(a)==='1 connected');check('Leave and rejoin different room',true);
 await join(b,'lab');await until(()=>connected(a)==='2 connected'&&b.els.scenarios.children[2].getAttribute('aria-current')==='step');check('Rejoin receives current shared scenario',true);
 // Test actual HTTP delivery time of the 3 local application resources, without claiming browser load time.
 for(let i=0;i<12;i++){const t=performance.now();const responses=await Promise.all(['/','/style.css','/app.js'].map(p=>fetch(base+p)));await Promise.all(responses.map(r=>r.arrayBuffer()));if(!responses.every(r=>r.ok))throw Error('Failed fetch');timing('three_resource_http_fetch',i+1,t);}
 check('Twelve resource fetch trials',timings.filter(t=>t.metric==='three_resource_http_fetch').length===12);
 const summary={};for(const k of new Set(timings.map(t=>t.metric))){const v=timings.filter(t=>t.metric===k).map(t=>t.ms).sort((a,b)=>a-b),n=v.length;summary[k]={n,median_ms:+((v[(n-1)>>1]+v[n>>1])/2).toFixed(2),min_ms:+v[0].toFixed(2),max_ms:+v[n-1].toFixed(2),mean_ms:+(v.reduce((a,b)=>a+b,0)/n).toFixed(2)};}
 const result={environment:{node:process.version,platform:os.platform()+' '+os.arch(),cpu:os.cpus()[0].model,poll_interval_ms:450,network:'127.0.0.1 loopback, no throttling',renderer:'@napi-rs/canvas, 1000 × 570 pixels',client_harness:'Node VM with minimal DOM stand-in, real client script and HTTP requests',date_utc:new Date().toISOString(),note:'No browser engine or human participants. Timings include harness scheduling; no web page load or real-world usability claim.'},functional_checks:checks,passed:checks.filter(x=>x.status==='PASS').length,total:checks.length,timing_summary:summary,resource_bytes:['index.html','style.css','app.js'].map(f=>({file:f,bytes:fs.statSync(path.join(ROOT,'public',f)).size}))};
 fs.writeFileSync(path.join(E,'results.json'),JSON.stringify(result,null,2));
 const csv=(rows)=>[Object.keys(rows[0]).join(','),...rows.map(r=>Object.values(r).map(x=>'"'+String(x).replaceAll('"','""')+'"').join(','))].join('\n')+'\n';
 fs.writeFileSync(path.join(E,'functional_tests.csv'),csv(checks));fs.writeFileSync(path.join(E,'timings.csv'),csv(timings));
 console.log(JSON.stringify(result,null,2));if(result.passed!==result.total)process.exitCode=1;
 }finally{await Promise.allSettled(clients.map(c=>c.stop()));server.kill()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
