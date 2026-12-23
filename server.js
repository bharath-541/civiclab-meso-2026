'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const rooms = new Map();
const valid = /^[a-zA-Z0-9_-]{1,32}$/;
const origin = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8080);
const publicFiles = {'/':'index.html','/index.html':'index.html','/app.js':'app.js','/style.css':'style.css'};
const types = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
function reply(res,status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
function clean(now){for(const [id,room] of rooms){for(const [pid,p] of room.members){if(now-p.seen>30000)room.members.delete(pid);}if(!room.members.size)rooms.delete(id);}}
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(req.method==='GET' && Object.hasOwn(publicFiles,url.pathname)){
    const file=path.join(__dirname,'public',publicFiles[url.pathname]);
    return fs.readFile(file,(err,buf)=>{if(err)return reply(res,404,{error:'File unavailable'});res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store'});res.end(buf);});
  }
  if(req.method==='POST' && url.pathname==='/api/room'){
    try{
      let body='';
      for await (const chunk of req){body+=chunk;if(body.length>4096)return reply(res,413,{error:'Request too large'});}
      const {room,id,action,scenario,ready}=JSON.parse(body);
      if(typeof room!=='string'||typeof id!=='string'||!valid.test(room)||!valid.test(id)||!['poll','select','ready','leave'].includes(action))return reply(res,400,{error:'Invalid room request'});
      if(action==='select'&&(!Number.isInteger(scenario)||scenario<0||scenario>4))return reply(res,400,{error:'Invalid scenario'});
      if(action==='ready'&&typeof ready!=='boolean')return reply(res,400,{error:'Invalid readiness'});
      const now=Date.now();clean(now);
      if(action==='leave'){rooms.get(room)?.members.delete(id);clean(now);return reply(res,200,{ok:true});}
      if(!rooms.has(room))rooms.set(room,{scenario:0,revision:0,members:new Map()});
      const state=rooms.get(room);
      if(!state.members.has(id)&&state.members.size>=6)return reply(res,409,{error:'Room full'});
      if(!state.members.has(id))state.members.set(id,{seen:now,ready:false});
      const member=state.members.get(id);member.seen=now;
      if(action==='select'&&state.scenario!==scenario){state.scenario=scenario;state.revision++;for(const p of state.members.values())p.ready=false;}
      if(action==='ready')member.ready=ready;
      return reply(res,200,{scenario:state.scenario,revision:state.revision,members:[...state.members].map(([memberId,p])=>({id:memberId,ready:p.ready}))});
    }catch(e){return reply(res,400,{error:'Invalid JSON'});}
  }
  reply(res,404,{error:'Not found'});
});
server.listen(port,origin,()=>console.log('CivicLab running at http://'+origin+':'+server.address().port));
