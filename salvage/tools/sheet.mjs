// Pictures of set scenes, to look at: node tools/sheet.mjs <out dir> [scene,…] — needs `npx vite preview --port 4197`.
import { createRequire } from "node:module"; import fs from "node:fs";
let pw; for (const at of [import.meta.url, new URL("../../game/package.json", import.meta.url)]) try { pw = createRequire(at)("playwright"); break; } catch { /* next */ }
const out = process.argv[2] || "sheet", only = process.argv[3]?.split(","); fs.mkdirSync(out, { recursive: true });
const face = "const face=(x,z,p=0)=>{me.yaw=Math.atan2(-(x-me.x),-(z-me.z));me.pitch=p;}; const put=(p,x,z)=>{p.x=x;p.z=z;p.vx=p.vz=0;p.moved=0;}; const ent=(t,i=0)=>s.ents.filter(e=>e.type===t)[i]; const free=(x,z,r)=>{let b=null,bd=1e9;for(let a=0;a<24;a++){const q={x:x+Math.cos(a/24*6.283)*r,z:z+Math.sin(a/24*6.283)*r};const o={...q};s.nav.slide(o);const ok=Math.hypot(o.x-q.x,o.z-q.z)<0.01&&s.nav.see(q.x,q.z,x,z,0.5);if(ok&&Math.abs(a-12)<bd){bd=Math.abs(a-12);b=q;}}return b||{x,z};};";
const SCENES = {
  hall: "put(me,s.map.start.x+3.5,s.map.start.z-4.5); face(s.map.lift.x-1,s.map.lift.doorZ); s.people.slice(1).forEach((p,i)=>{put(p,s.map.start.x-1.2+i*1.1,s.map.start.z-1.4-(i%2)*0.7);p.yaw=[2.6,0.4,3.6,-1.2][i];});",
  crew: "const c=s.map.start; put(me,c.x,c.z-5); face(c.x,c.z-1); s.people.slice(1).forEach((p,i)=>{put(p,c.x-1.35+i*0.9,c.z-2.4);p.yaw=[0.3,0,-0.2,2.8][i];p.light=i===1;}); s.people[2].weapon='gun'; s.people[3].swing=0.42; s.people[1].inv=['coil','drum','meds'];",
  row: "const e=ent('row'); for(const i of [2,5,1,6]) e.add(i); e.known=true; e.fig.forEach(f=>f.born=9); const q=free(e.x,e.z,3.4); put(me,q.x,q.z); face(e.x,e.z);",
  rowwalk: "const e=ent('row'); e.known=true; e.awake=true; for(const i of [2,5]) e.add(i); const q=free(e.x,e.z,3.2); put(me,q.x,q.z); face(e.x,e.z); e.fig.forEach((f,i)=>{f.walk=1;f.yaw=me.yaw+Math.PI; f.x+=(q.x-f.x)*0.25*(i%2+0.4); f.z+=(q.z-f.z)*0.25*(i%2+0.4);});",
  ceiling: "const e=ent('ceiling'); const q=free(e.x,e.z,4.5); put(me,q.x,q.z); face(e.x,e.z,0.2); e.charge=0.5;",
  ceildown: "const e=ent('ceiling'); e.state='down'; e.t=30; const q=free(e.x,e.z,4.5); put(me,q.x,q.z); face(e.x,e.z,-0.25);",
  teeth: "const e=ent('teeth'); const q=free(e.x,e.z,3.6); put(me,q.x,q.z); face(e.x,e.z,-0.35);",
  teethout: "const e=ent('teeth'); e.out=true; e.grow=1.2; const q=free(e.x,e.z,3.6); put(me,q.x,q.z); face(e.x,e.z,-0.35);",
  rewind: "const e=ent('rewind'); const q=free(e.x,e.z,2.8); put(me,q.x,q.z); face(e.x,e.z); e.yaw=me.yaw+Math.PI-0.35; e.state='play';",
  loot: "const it=s.items.find(i=>i.y>0.3); const q=free(it.x,it.z,1.5); ['coil','meds','cells','drum','gauge','sample','tape','battery','ammo','medkit'].forEach((k,i)=>0); put(me,q.x,q.z); face(it.x,it.z,-0.35);",
  items: "const c=s.map.start; put(me,c.x,c.z-3.4); face(c.x,c.z-1,-0.62); s.items.length=0; ['coil','meds','cells','drum','gauge','sample','tape','battery','ammo','medkit'].forEach((k,i)=>s.addItem(k,c.x-1+(i%5)*0.5,0,c.z-2.2+Math.floor(i/5)*0.55,Math.PI)); s.people.slice(1).forEach((p,i)=>put(p,c.x-3-i*0.7,c.z-5));",
  platform: "const r=s.map.rooms.find(r=>r.type==='platform'); const c={x:(r.x+2)*1.5,z:(r.y+r.h/2)*1.5}; const q=free(c.x,c.z,0.4); put(me,q.x,q.z); face((r.x+r.w)*1.5,(r.y+r.h/2)*1.5);",
  machine: "const r=s.map.rooms.find(r=>r.type==='machine'); const q=free((r.cx+0.5)*1.5,(r.cy+0.5)*1.5,2.6); put(me,q.x,q.z); face((r.cx+0.5)*1.5,(r.cy+0.5)*1.5);",
  shops: "const r=s.map.rooms.find(r=>r.type==='shops'); const q=free((r.cx+0.5)*1.5,(r.cy+0.5)*1.5,2.6); put(me,q.x,q.z); face((r.cx+0.5)*1.5,(r.cy+0.5)*1.5);",
  office: "const r=s.map.rooms.find(r=>r.type==='office'); const q=free((r.cx+0.5)*1.5,(r.cy+0.5)*1.5,2.6); put(me,q.x,q.z); face((r.cx+0.5)*1.5,(r.cy+0.5)*1.5);",
  drain: "const r=s.map.rooms.find(r=>r.type==='drain'); const q=free((r.cx+0.5)*1.5,(r.cy+0.5)*1.5,2.6); put(me,q.x,q.z); face((r.cx+0.5)*1.5,(r.cy+0.5)*1.5);",
  breakfx: "const e=ent('row'); const q=free(e.x,e.z,2.8); put(me,q.x,q.z); face(e.x,e.z); g.after=()=>{ g.view.on('break',{x:e.x-0.7,z:e.z}); g.view.on('thud',{id:'me',x:e.fig[0].x,z:e.fig[0].z}); g.view.effects(0.3); };",
  shotfx: "const c=s.map.start; put(me,c.x+2,c.z-5); face(c.x-3,c.z-4); me.weapon='gun'; g.after=()=>{ g.view.on('shot',{id:'me',x:me.x,z:me.z,tx:me.x-3,tz:me.z+0.6}); g.view.effects(0.04); };",
  fallfx: "const e=ent('ceiling'); const q=free(e.x,e.z,4.8); put(me,q.x,q.z); face(e.x,e.z,-0.05); g.after=()=>{ e.state='down'; e.t=30; g.view.on('ceilfall',{x:e.x,z:e.z}); g.view.shake=0; g.view.effects(0.36); };",
  teethfx: "const e=ent('teeth'); const q=free(e.x,e.z,3.8); put(me,q.x,q.z); face(e.x,e.z,-0.3); g.after=()=>{ e.out=true; e.grow=1.2; g.view.on('teethout',{x:e.x,z:e.z}); g.view.shake=0; g.view.effects(0.24); };",
  tapefx: "const e=ent('rewind'); const q=free(e.x,e.z,2.8); put(me,q.x,q.z); face(e.x,e.z); e.yaw=me.yaw+Math.PI-0.35; g.after=()=>{ g.view.on('rewinddead',{x:e.x,z:e.z}); g.view.on('echo',{x:e.x,z:e.z}); g.view.effects(0.26); };",
  gun: "const c=s.map.start; put(me,c.x+2,c.z-5); face(c.x-3,c.z-4); me.weapon='gun';", dark: "const c=s.map.start; put(me,c.x+2,c.z-5); face(c.x-3,c.z-4); me.light=false; s.people.slice(1).forEach(p=>p.light=false);",
  flood: "s.t=640; s.step(0.01); const c=s.map.start; put(me,c.x+2,c.z-5); face(c.x-3,c.z-2,-0.1);", down: "const c=s.map.start; put(me,c.x+1,c.z-4.4); const p=s.people[1]; put(p,c.x+0.6,c.z-1.2); p.state='down'; p.downT=30; p.light=false; face(p.x,p.z,-0.45);", map: "s.map.rooms.forEach(r=>s.seenRooms.add(r.i)); s.learn('row'); s.learn('teeth','뛰거나 큰 진동이 나면 돋아난다'); g.hud.mapOn=true;",
};
const b = await pw.chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), names = Object.keys(SCENES).filter((n) => !only || only.includes(n)); let bad = 0;
const work = async () => { while (names.length) { const n = names.shift(), p = await b.newPage({ viewport: { width: 800, height: 450 } }); p.on("pageerror", (e) => { bad++; console.log("ERR", n, e.message, String(e.stack).split("\n")[1]); }); p.on("console", (m) => { if (m.type() === "error") { bad++; console.log(n, m.text().slice(0, 500)); } });
  await p.goto(`http://localhost:4197/?auto&nolock&norender&seed=${process.env.SEED || 3}`); await p.waitForFunction(() => window.__game); await p.evaluate(`(()=>{const g=window.__game,s=g.sim,me=g.me; g.paused=true; ${face} ${SCENES[n]} g.hud.toasts.length=0; for(let i=0;i<7;i++){ s.t+=0.05; g.view.sway.x=g.view.sway.y=0; g.view.frame(0.12);} if(g.after){ g.after(); g.view.frame(0.02);} g.view.aim=s.target(me); g.hud.frame(0,g.view,g.view.aim); g.view.frame=()=>{}; })()`); await p.screenshot({ path: `${out}/${n}.png` }); await p.close(); } };
await Promise.all([work(), work(), work()]); await b.close(); process.exit(bad ? 1 : 0);
