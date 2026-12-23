'use strict';
const lessons=[
 {
  title:'Push-button pedestrian signal',
  kind:'Road safety',
  role:'Pedestrian',
  label:'Push-button signal & countdown timer',
  q:'You arrive at the roadside beside a signal pole. How does the crossing workflow protect both pedestrians and drivers?',
  context:'In Singapore, waiting pedestrians stand on the kerb beside the signal pole and press the demand button. A countdown timer switches vehicle signals to RED and displays GREEN MAN so crossing is orderly and predictable.',
  reflection:'Compare Singapore’s actuated push-button crossings and Green Man countdowns with pedestrian signal compliance at busy Indian intersections.',
  options:[
   'Press the pole button, wait until the timer turns vehicle signals RED and pedestrian signal GREEN, and check stopped traffic before crossing.',
   'Step straight onto the carriageway without pressing the pole button or waiting for vehicles to receive a RED phase.'
  ],
  correct:0,
  good:'Pressing the crossing button triggers the controlled phase change, giving vehicles a clear RED stop signal and pedestrians a protected GREEN crossing window.',
  bad:'Entering the carriageway before the demand timer stops traffic exposes pedestrians to approaching vehicles and disrupts orderly junction timing.'
 },
 {
  title:'Zebra crossing & yielding',
  kind:'Road safety',
  role:'Pedestrian',
  label:'Unsignalised zebra crossing',
  q:'A car is approaching an unsignalised zebra crossing. What is the safer habit observed at controlled urban crossings?',
  context:'White zebra markings designate pedestrian priority, yet safe crossings depend on mutual predictability: drivers slow down early while pedestrians verify vehicles have stopped.',
  reflection:'Discuss why painted zebra stripes in India often fail without predictable driver yielding and pedestrian verification.',
  options:[
   'Assume road paint alone forces every approaching driver to halt instantly.',
   'Wait at the kerb, confirm approaching drivers slow and yield behind the stop line, then cross steadily.'
  ],
  correct:1,
  good:'Road markings work best alongside mutual verification: confirming vehicles have slowed behind the stop line prevents conflict.',
  bad:'Markings alone do not physically stop a vehicle; waiting until approaching drivers actually yield keeps the crossing safe.'
 },
 {
  title:'Lane discipline & footpaths',
  kind:'Road safety',
  role:'Driver & Road Planner',
  label:'Multi-lane discipline & footpath access',
  q:'Near a busy urban corridor, how do disciplined road users maintain safety and smooth traffic flow?',
  context:'Singapore drivers maintain single-file lane discipline inside marked lanes and stay clear of pedestrian footpaths, minimizing lateral weaving and conflict points.',
  reflection:'Discuss how strict lane adherence and clear pedestrian paths could reduce lateral near-misses in India’s mixed heterogeneous traffic.',
  options:[
   'Maintain centered lane discipline inside marked lanes, respect stop lines, and keep footpaths unobstructed for pedestrians.',
   'Weave across dashed lane dividers or ride along the footpath edge to bypass queued cars.'
  ],
  correct:0,
  good:'Staying inside marked lanes and keeping footpaths clear stabilizes traffic gaps, lowers lateral collision risk, and protects pedestrians.',
  bad:'Lane straddling and footpath encroachment introduce unpredictable lateral conflicts and push pedestrians into moving traffic.'
 },
 {
  title:'Marina Barrage rainwater capture',
  kind:'Water engineering',
  role:'Urban Water Planner',
  label:'Marina Barrage rainwater & flood barrier',
  q:'How does Singapore’s Marina Barrage capture rainwater on an island—and what lesson applies to Indian cities?',
  context:'A 350 m dam with nine hydraulic crest gates separates seawater from the 10,000-hectare Marina Catchment to form a freshwater reservoir. During monsoon surges at high tide, gates stay shut while drainage pumps discharge excess floodwater.',
  reflection:'Discuss how Indian coastal and monsoon cities can combine urban lake conservation, rainwater harvesting, and surge-control infrastructure.',
  options:[
   'Separate saline water with controlled barriers, store urban rainwater in protected freshwater basins, and pair retention with flood drainage.',
   'Allow tidal seawater to mix with urban stormwater runoff and discharge all monsoon rainfall uncollected.'
  ],
  correct:0,
  good:'Separating saline tides while capturing urban runoff turns monsoon rain into reliable freshwater storage and reduces urban flooding.',
  bad:'Uncontrolled mixing and uncollected runoff waste scarce freshwater while leaving low-lying urban neighbourhoods exposed to flood surges.'
 },
 {
  title:'Tap purity, hardness & NEWater',
  kind:'Water quality',
  role:'Resident & Engineer',
  label:'NEWater reclamation & soft tap quality',
  q:'Singapore tap water is WHO-compliant and typically soft (<50 mg/L CaCO3 in NEWater). How should residents manage treated water?',
  context:'Microfiltration, reverse osmosis, and UV disinfection produce low-hardness NEWater that supplements reservoirs. In contrast, untreated urban borewell water in India often exceeds BIS IS 10500 acceptable hardness limits (200 mg/L CaCO3).',
  reflection:'Discuss why low-hardness potable tap supply requires both multi-stage engineering and responsible household conservation.',
  options:[
   'Prevent household waste, fix dripping taps promptly, and support local rainwater recharge alongside treatment.',
   'Leave taps running freely because membrane treatment makes conservation unnecessary.'
  ],
  correct:0,
  good:'Advanced treatment and household stewardship work together; lowering demand preserves reservoir reserves and treatment energy.',
  bad:'Membrane filtration and RO require substantial infrastructure and energy; wasting treated tap water still stresses supply systems.'
 }
];

const $=id=>document.getElementById(id);
const canvas=$('scene'),ctx=canvas.getContext('2d');
const id='p'+crypto.getRandomValues(new Uint32Array(2)).join('');
let room='demo',state={scenario:0,revision:0,members:[]},answers={},angle=0,connected=false,busy=false,ready=false;
let generation=0,chain=Promise.resolve();

// Interactive scene states reflecting the student's Singapore observations
let signalPhase='idle'; // 'idle' | 'countdown' | 'walk'
let signalTimerVal=0;
let signalInterval=null;
let barrageStorm=false; // false = normal freshwater retention, true = heavy monsoon + high tide pumping
let compareHardness=false; // false = Singapore soft tap focus, true = India BIS IS 10500 / borewell contrast

function setStatus(text){$('connection').textContent=text;}

function clearSignalTimer(){
 if(signalInterval){clearInterval(signalInterval);signalInterval=null;}
}

function updateSimControls(){
 const s=state.scenario;
 const sb=$('signal-btn'),bb=$('barrage-btn'),wb=$('water-btn'),st=$('sim-status');
 sb.hidden=s!==0;
 bb.hidden=s!==3;
 wb.hidden=s!==4;
 if(s===0){
  if(signalPhase==='idle'){
   sb.disabled=false;
   sb.textContent='Press crossing pole button';
   st.textContent='Traffic: GREEN · Pedestrian: WAIT';
  }else if(signalPhase==='countdown'){
   sb.disabled=true;
   sb.textContent='Crossing requested…';
   st.textContent='Pole timer: '+signalTimerVal+'s → Switching signals';
  }else{
   sb.disabled=false;
   sb.textContent='Reset crossing cycle';
   st.textContent='Traffic: RED · Pedestrian: GREEN MAN ('+signalTimerVal+'s)';
  }
 }else if(s===3){
  bb.textContent=barrageStorm?'Switch to normal catchment':'Simulate monsoon + high tide';
  st.textContent=barrageStorm?'Gates CLOSED · Drainage pumps active':'Freshwater retention · Crest gates balanced';
 }else if(s===4){
  wb.textContent=compareHardness?'Show SG NEWater focus':'Compare SG vs. hard borewell';
  st.textContent=compareHardness?'SG Soft (<50 mg/L) vs. Borewell (>300 mg/L)':'NEWater <50 mg/L CaCO3 · WHO compliant';
 }else{
  st.textContent=s===1?'Verify vehicles yield behind stop line':'Single-file lane keeping & clear footpath';
 }
}

function renderLesson(){
 const s=lessons[state.scenario],answer=answers[state.scenario];
 $('category').textContent=s.kind.toUpperCase();
 $('scenario-title').textContent=s.title;
 $('role').textContent='YOUR ROLE: '+s.role.toUpperCase();
 $('scene-label').textContent=s.label;
 $('question').textContent=s.q;
 $('context').textContent=s.context;
 $('reflection').textContent=s.reflection;
 $('choices').replaceChildren(...s.options.map((option,i)=>{
   const b=document.createElement('button');b.className='choice';b.textContent=option;b.dataset.choice=i;
   b.setAttribute('aria-pressed',String(answer===i));
   if(answer!==undefined){b.disabled=true;if(i===answer)b.classList.add(i===s.correct?'selected':'wrong');}
   b.onclick=()=>{if(answers[state.scenario]!==undefined)return;answers[state.scenario]=i;renderLesson();draw();};
   return b;
 }));
 const f=$('feedback');f.hidden=answer===undefined;
 if(!f.hidden){const ok=answer===s.correct;f.textContent=(ok?'Correct. ':'Consider this. ')+(ok?s.good:s.bad);f.className=ok?'':'incorrect';}
 $('next').hidden=answer===undefined||state.scenario===4;
 $('scenarios').replaceChildren(...lessons.map((item,i)=>{
   const b=document.createElement('button');b.className='nav-btn'+(i===state.scenario?' active':'');b.dataset.scenario=i;b.setAttribute('aria-current',i===state.scenario?'step':'false');
   const n=document.createElement('span');n.className='num';n.textContent=i+1;
   const t=document.createElement('strong');t.textContent=item.title;
   const c=document.createElement('span');c.textContent=answers[i]===undefined?'':'✓';
   b.append(n,t,c);b.onclick=()=>send('select',{scenario:i});return b;
 }));
 const total=Object.keys(answers).length,correct=Object.entries(answers).filter(([i,a])=>lessons[i].correct===a).length;
 $('progress').value=total;$('progress-count').textContent=total+' / 5';
 $('score').textContent='First choices: '+correct+' correct / '+total+' attempted';
 canvas.setAttribute('aria-label',s.label+'. '+s.context);
 updateSimControls();
}

function renderRoom(){
 $('member-count').textContent=state.members.length+' connected';
 $('ready-count').textContent=state.members.filter(m=>m.ready).length+' ready to discuss';
 ready=!!state.members.find(m=>m.id===id)?.ready;
 $('ready').setAttribute('aria-pressed',String(ready));
 $('ready').textContent=ready?'Cancel readiness':"I'm ready to discuss";
 $('members').replaceChildren(...state.members.map((m,i)=>{
   const e=document.createElement('span');e.className='member'+(m.ready?' is-ready':'');
   e.textContent=m.id===id?'You':'Peer '+(i+1);return e;
 }));
}

function send(action,extra={}){
 const g=generation,roomAtSend=room;
 chain=chain.then(async()=>{
  if(g!==generation)return;
  busy=true;
  try{
   const response=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:roomAtSend,id,action,...extra})});
   const next=await response.json();if(g!==generation)return;
   if(!response.ok)throw Error(next.error||'Room error');
   if(action==='leave')return;
   const change=state.scenario!==next.scenario||!connected;
   const memberChange=JSON.stringify(state.members)!==JSON.stringify(next.members);
   state=next;connected=true;setStatus('Connected');
   if(change){clearSignalTimer();signalPhase='idle';renderLesson();}
   if(change||memberChange){renderRoom();draw();}
  }catch(e){if(g===generation){connected=false;setStatus('Offline: '+e.message);}}
  finally{busy=false;}
 });
 return chain;
}

$('signal-btn').onclick=()=>{
 if(signalPhase==='walk'){clearSignalTimer();signalPhase='idle';signalTimerVal=0;updateSimControls();draw();return;}
 if(signalPhase!=='idle')return;
 clearSignalTimer();
 signalPhase='countdown';signalTimerVal=3;updateSimControls();draw();
 signalInterval=setInterval(()=>{
  signalTimerVal--;
  if(signalTimerVal<=0){
   clearSignalTimer();
   signalPhase='walk';signalTimerVal=12;
  }
  updateSimControls();draw();
 },220);
};

$('barrage-btn').onclick=()=>{barrageStorm=!barrageStorm;updateSimControls();draw();};
$('water-btn').onclick=()=>{compareHardness=!compareHardness;updateSimControls();draw();};

$('join').onclick=()=>{
 const next=$('room').value.trim();if(!/^[a-zA-Z0-9_-]{1,32}$/.test(next)){setStatus('Invalid room code');return;}
 const old=room;if(old===next){send('poll');return;}
 fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:old,id,action:'leave'}),keepalive:true}).catch(()=>{});
 generation++;room=next;state={scenario:0,revision:0,members:[]};connected=false;clearSignalTimer();signalPhase='idle';renderLesson();renderRoom();draw();send('poll');
};
$('ready').onclick=()=>send('ready',{ready:!ready});
$('next').onclick=()=>send('select',{scenario:Math.min(4,state.scenario+1)});
$('restart').onclick=()=>{answers={};clearSignalTimer();signalPhase='idle';barrageStorm=false;compareHardness=false;renderLesson();draw();};
$('rotate-left').onclick=()=>{angle=Math.max(-0.35,angle-.17);draw();};
$('rotate-right').onclick=()=>{angle=Math.min(.35,angle+.17);draw();};
window.addEventListener('pagehide',()=>{navigator.sendBeacon('/api/room',new Blob([JSON.stringify({room,id,action:'leave'})],{type:'application/json'}));});
setInterval(()=>{if(!busy)send('poll');},450);

// Isometric 3D-to-2D projection engine (original canvas geometry).
let theta=.68;const scale=31;
function project(x,y,z){const a=theta+angle,c=Math.cos(a),s=Math.sin(a);return [500+scale*(x*c-z*s),325+scale*(.49*(x*s+z*c)-y)];}
function poly(points,color,stroke){ctx.beginPath();points.forEach((p,i)=>{const [x,y]=project(...p);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
function shade(c,f){const v=parseInt(c.slice(1),16);return '#'+[v>>16,(v>>8)&255,v&255].map(x=>Math.min(255,Math.round(x*f)).toString(16).padStart(2,'0')).join('');}
function box(x,z,w,d,h,color,y=0){poly([[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]],shade(color,.78));poly([[x+w,y,z],[x+w,y,z+d],[x+w,y+h,z+d],[x+w,y+h,z]],shade(color,.61));poly([[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d]],color);}
function flat(x,z,w,d,color,y=.025){poly([[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]],color);}
function label(x,y,z,t,fg='#25474e',bg='#ffffffee'){let [a,b]=project(x,y,z);ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillStyle=bg;const w=ctx.measureText(t).width+14;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(a-w/2,b-14,w,21,5);else ctx.rect(a-w/2,b-14,w,21);ctx.fill();ctx.fillStyle=fg;ctx.fillText(t,a,b);}
function tree(x,z){box(x-.13,z-.13,.27,.27,1.25,'#98785a');box(x-.53,z-.53,1.06,1.06,.83,'#65ad83',1.1);box(x-.39,z-.39,.78,.78,.6,'#87c49a',1.76);}
function avatar(x,z,color,tag){box(x-.21,z-.16,.42,.32,.62,color);box(x-.17,z-.16,.34,.32,.32,'#e9b992',.62);label(x,1.2,z,tag);}
function building(x,z,w,d,h,c){box(x,z,w,d,h,c);for(let floor=.7;floor<h-.2;floor+=.75){for(let dx=.25;dx<w-.2;dx+=.65){box(x+dx,z+d,.34,.025,.34,'#91b7bc',floor);}}}
function car(x,z,c){box(x,z,1.2,2.25,.42,c,.12);box(x+.12,z+.48,.96,1.14,.40,'#86b0bc',.54);box(x+.02,z+.07,.29,.25,.19,'#313d42',0);box(x+.9,z+1.78,.29,.25,.19,'#313d42',0);}

function pedPole(x,z,walk,countdown){
 // Pedestrian pole with push-button call box & signal head
 box(x,z,.14,.14,1.95,'#3d555a');
 // Push-button call unit on pole at waist height
 box(x-.08,z-.06,.30,.26,.42,'#ebbf42',.75);
 const btnColor=walk?'#2ea35c':(countdown?'#f39c12':'#cfd9db');
 box(x+.01,z+.19,.12,.05,.12,btnColor,.90);
 // Pedestrian signal head above
 box(x-.18,z-.14,.50,.36,.74,'#203338',1.65);
 box(x-.09,z+.21,.32,.05,.24,walk?'#46585c':'#db4f47',2.08);
 box(x-.09,z+.21,.32,.05,.24,walk?'#2fb86c':'#46585c',1.76);
}

function vehicleGantry(x,z,red){
 box(x,z,.14,.14,2.55,'#374a4f');
 box(x-1.6,z,.12,.12,0.14,'#374a4f',2.45);
 box(x-1.55,z-.12,.45,.30,.80,'#1f2f34',2.10);
 box(x-1.46,z+.17,.26,.06,.22,red?'#e74c3c':'#4c585c',2.60);
 box(x-1.46,z+.17,.26,.06,.22,red?'#4c585c':'#2ecc71',2.22);
}

function drawRoadWorld(s){
 // Asphalt 2-lane road, kerbs, stop lines, zebra stripes, buildings
 flat(-2.95,-7,5.9,14,'#4f5b62');
 flat(-4.3,-7,1.35,14,'#e4dfd3');flat(2.95,-7,1.35,14,'#e4dfd3');
 // Stop lines before zebra crossing
 flat(-2.8,-1.55,2.6,.18,'#f5f7f2',.04);
 flat(.2,1.35,2.6,.18,'#f5f7f2',.04);
 // Dashed lane center line
 for(let z=-6.7;z<7;z+=1.9)flat(-.06,z,.12,.95,'#f7d96d',.04);
 // Zebra crossing
 for(let i=0;i<8;i++)flat(-2.65+i*.69,-.65,.34,1.3,'#f9fbf6',.045);
 // Tactile paving pads at crossing approaches
 flat(-3.6,-.65,.62,1.3,'#d7b94e',.045);
 flat(3.0,-.65,.62,1.3,'#d7b94e',.045);
 building(-8.9,-6.6,2.8,3.4,4.2,'#dfc6a6');building(-5.8,-6.55,1.25,3.1,2.9,'#c4d6d2');building(5.6,-6.6,2.7,3.65,4.9,'#b5cbd2');
 tree(-7.1,-2.2);tree(6.2,-2.9);tree(-6.2,3.7);tree(7.4,5.7);

 if(s===0){
  const walk=signalPhase==='walk';
  const cd=signalPhase==='countdown';
  pedPole(-3.15,1.25,walk,cd);
  pedPole(3.05,-1.25,walk,cd);
  vehicleGantry(-1.35,-1.95,walk);
  // Cars stop behind stop line when walk=true, otherwise proceed through
  car(-2.15,walk?-4.3:-2.9,'#3d8f98');
  car(.85,walk?2.1:0.9,'#e8b962');
  avatar(walk?-1.2:-3.85,walk?0.0:1.25,'#1e7a6d','You');
  if(walk){
   label(-3.15,2.55,1.65,'GREEN MAN · '+signalTimerVal+'s','#116641','#e3f8ec');
   label(-1.6,3.55,-3.1,'VEHICLES: RED (STOPPED)','#992b24','#fdeaea');
  }else if(cd){
   label(-3.15,2.55,1.65,'BUTTON PRESSED · '+signalTimerVal+'s','#8d5509','#fff5dc');
   label(-1.6,3.55,-3.1,'VEHICLES: CLEARING','#78540a','#fff5dc');
  }else{
   label(-3.15,2.55,1.65,'WAIT · Push button','#9c3932','#fdeaea');
   label(-1.6,3.55,-3.1,'VEHICLES: GREEN','#145a32','#e8f7ee');
  }
 }else if(s===1){
  car(-2.15,-3.65,'#3d8f98');car(.85,2.25,'#e8b962');
  avatar(-3.55,0.2,'#1e7a6d','You');
  label(-1.55,1.25,-2.5,'Approaching car — wait until stopped','#25474e');
  label(0,1.1,0.1,'Zebra priority zone','#176b60');
 }else if(s===2){
  // Disciplined lane keeping across both carriageways + clear unobstructed footpath
  car(-2.2,-4.7,'#3d8f98');
  car(-2.2,-1.9,'#4b7ca6');
  car(.85,2.1,'#e8b962');
  avatar(-3.65,0.4,'#1e7a6d','You');
  avatar(-3.65,4.1,'#df9d47','Pedestrian');
  label(-1.6,1.5,-3.4,'Aligned in lane','#176b60','#e6f5ef');
  label(-3.8,1.5,-3.3,'Clear footpath','#25474e');
 }
}

function drawBarrageWorld(){
 // Left/back: 10,000 ha urban catchment + Marina Reservoir freshwater basin
 flat(-8.6,-6.5,17.2,13,'#cde2d3');
 building(-8.2,-6.1,1.9,2.3,3.6,'#d8c2a6');building(-5.9,-6.1,1.7,2.1,4.5,'#b7ccd2');
 building(-3.9,-6.1,1.5,2.0,3.1,'#c6d5ce');
 // Freshwater catchment & reservoir (left of dam)
 flat(-8.0,-3.2,8.1,8.8,barrageStorm?'#378fa8':'#42a9bf',.035);
 // 350m Marina Barrage Dam with 9 Crest Gates along x=0.1..1.2
 box(0.1,-3.4,1.1,9.2,.68,'#91a3a6',0);
 // 9 schematic crest gates along the barrage crest
 for(let i=0;i<9;i++){
  const gz=-3.0+i*0.98;
  const gateH=barrageStorm?0.36:0.18;
  box(0.32,gz,.48,.76,gateH,barrageStorm?'#2f4954':'#5b7c87',.68);
 }
 // Pumping station block at north end of dam
 box(-0.2,-4.0,1.7,1.1,1.15,'#6b8287',0);
 // Seawater / Marina Bay Strait on right side
 flat(1.2,-3.2,7.2,8.8,barrageStorm?'#215473':'#2a6f8e',barrageStorm?.08:.02);
 tree(-7.5,5.2);tree(6.9,5.1);
 avatar(-5.2,4.9,'#1e7a6d','You');
 label(-4.6,0.4,-0.6,'Freshwater Reservoir','#144d5c');
 label(0.65,2.15,3.2,barrageStorm?'9 Crest Gates CLOSED (High Tide)':'Marina Barrage (9 Crest Gates)','#25474e');
 label(4.9,0.4,1.2,barrageStorm?'Storm Surge + Seawater':'Seawater Strait','#1b465e');
 if(barrageStorm)label(0.65,2.35,-3.7,'7 Drainage Pumps Active','#9c3932','#fdeaea');
}

function drawWaterQualityWorld(){
 flat(-8.5,-6.4,17,12.8,'#d6e1d4');flat(-8,-5.9,16,2.4,'#4eabbf');
 const stages=['Microfiltration','Reverse osmosis','UV disinfection'];
 for(let i=0;i<3;i++){
  let x=-7+i*5.3;
  box(x,-2.5,3.5,3.5,.35,'#b5c6c7');
  box(x+.35,-2.1,2.8,2.7,1.4,['#a7d2d8','#6eabc0','#b4a8d9'][i],.35);
  box(x+.65,-1.8,2.2,2.1,.15,'#e7f5f6',1.75);
  label(x+1.75,2.35,-.7,stages[i]);
  if(i<2)box(x+3.4,-.8,2.0,.35,.28,'#428f9e',.6);
 }
 label(6.9,.2,-5.3,'Treated Reservoir');tree(-7,4.6);tree(7,4.6);
 avatar(-5.5,3.5,'#1e7a6d','You');

 // Visual Water Hardness Comparison Panel on canvas (projected card overlay)
 ctx.save();
 ctx.fillStyle='rgba(255,255,255,0.93)';
 ctx.strokeStyle='#b9d1cb';ctx.lineWidth=1.5;
 ctx.beginPath();if(ctx.roundRect)ctx.roundRect(455,345,515,175,10);else ctx.rect(455,345,515,175);
 ctx.fill();ctx.stroke();
 ctx.fillStyle='#1c343b';ctx.font='bold 14px system-ui';ctx.textAlign='left';
 ctx.fillText('Tap Water Hardness Profile (mg/L as CaCO3)',475,372);

 const bars=[
  {name:'SG NEWater / Soft Tap (<50 mg/L)',val:43,max:400,col:'#1b8a77'},
  {name:'India BIS IS 10500 Acceptable (200 mg/L)',val:200,max:400,col:'#4c829e'},
  {name:compareHardness?'Untreated Urban Borewell (~350 mg/L)':'SG Blended Tap Range (~40–100 mg/L)',val:compareHardness?350:75,max:400,col:compareHardness?'#c86432':'#389e8c'}
 ];
 bars.forEach((b,idx)=>{
  const y=396+idx*41;
  ctx.fillStyle='#2c484e';ctx.font='600 12px system-ui';
  ctx.fillText(b.name,475,y);
  ctx.fillStyle='#e4efec';ctx.fillRect(475,y+7,465,13);
  ctx.fillStyle=b.col;ctx.fillRect(475,y+7,Math.round(465*(b.val/b.max)),13);
 });
 ctx.restore();
}

function draw(){
 const s=state.scenario;
 ctx.clearRect(0,0,1000,570);
 const grad=ctx.createLinearGradient(0,0,0,570);grad.addColorStop(0,'#e6f3f0');grad.addColorStop(1,'#bcdad8');
 ctx.fillStyle=grad;ctx.fillRect(0,0,1000,570);
 box(-9,-7,18,14,.25,'#a1c6a0',-.25);
 if(s<3)drawRoadWorld(s);
 else if(s===3)drawBarrageWorld();
 else drawWaterQualityWorld();

 let others=state.members.filter(m=>m.id!==id);
 others.forEach((m,i)=>{
  const px=s===3?(-2.8+i*1.35):(s===4?(-3.6+i*1.1):(3.55+(i%2)*0.7));
  const pz=s===3?5.0:(s===4?4.1:(-0.4+i*1.1));
  avatar(px,pz,m.ready?'#468e59':'#8266a5','Peer '+(i+1));
 });
 const answer=answers[s];
 if(answer!==undefined){
  const ok=answer===lessons[s].correct;
  label(0,0,6.2,ok?'Decision recorded: correct':'Decision recorded: review',ok?'#176b60':'#945821');
 }
}

renderLesson();renderRoom();draw();send('poll');
