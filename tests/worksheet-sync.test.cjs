const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const html = fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const s = html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'));
new Function(s);
function part(a,b) { const i=s.indexOf(a), j=s.indexOf(b,i); assert(i>=0 && j>i,a); return s.slice(i,j); }
const code = [
 'const clone = o => JSON.parse(JSON.stringify(o));',
 part("const it = (s, c)", "/* ---------- 공유 링크"),
 part("const CAL_API =", "function calDlg(html)"),
 part("const PROJ_API =", "async function openCalendar(")
].join('\n');
const mk = new Function('fetch','staff','mem',`
const localStorage = {getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=v},removeItem:k=>{delete mem[k]}};
const $=()=>null, renderToolbar=()=>{}, renderForm=()=>{}, renderResults=()=>{};
const confirm=()=>true,toast=()=>{},setTimeout=()=>0,clearTimeout=()=>{};
${code}
setCalKey({name:staff,key:'key-'+staff});
function on(){switchProjectScope(staff,true);localStorage.setItem(scopedKey(SYNC_FLAG),'1')}
function record(name,L){const st=normalizeState(defaultState());st.projectName=name;st.chain.faces[0].L=L;return {state:st,savedAt:L}}
function put(name,L){const p=loadProjects(true);p[name]=record(name,L);storeProjects(p)}
function del(name){const p=loadProjects(true);delete p[name];storeProjects(p)}
return {on,put,del,record,projects:()=>loadProjects(true),sync:syncProjects,scope:()=>projectScope,
  schedule:refreshSchedule,merge:mergeWorksheets,same:sameWorksheet,notice:scheduleNotice,
  setActive:(st)=>{state=st},active:()=>state,latest:()=>syncedSchedule,
  switchTo:(name)=>{switchProjectScope(name,false);setCalKey({name,key:'key-'+name})}};
`);
const servers = new Map();let offline=false, forceConflict=false, scheduleSize=3000, beforePut=null;
const fetch = async (url,opts={}) => {
 if (offline) throw Error('network');
 const u=new URL(url), name=u.searchParams.get('name'), key=opts.headers['X-App-Key'];
 assert.equal(key,'key-'+name);
 const res=(status,data)=>({status,ok:status>=200&&status<300,json:async()=>structuredClone(data)});
 if(u.pathname.endsWith('led_events'))return res(200,{events:[{id:'event-a',title:'LED',start:'2026-12-28',end:'2026-12-29',description:'LED사이즈: '+scheduleSize+'x2000\nLED피치:2.5'}]});
 const old=servers.get(name)||{revision:0,projects:{}};
 if(opts.method!=='PUT')return res(200,old);
 if(beforePut){const cb=beforePut;beforePut=null;cb()}
 const body=JSON.parse(opts.body);
 if(forceConflict){forceConflict=false;servers.set(name,{revision:old.revision+1,projects:old.projects});return res(409,{error:'conflict',revision:old.revision+1})}
 if(body.revision!==old.revision)return res(409,{error:'conflict',revision:old.revision});
 servers.set(name,{revision:old.revision+1,projects:body.projects});return res(200,{revision:old.revision+1});
};
const L=(p,n)=>p[n]?.state.chain.faces[0].L;
(async()=>{
 const A=mk(fetch,'A',{}), B=mk(fetch,'A',{}), C=mk(fetch,'B',{});
 A.put('현장',3333); A.on(); await A.sync(); B.on(); await B.sync();
 assert.equal(L(B.projects(),'현장'),3333); console.log('PASS legacy migration and second device restore');
 C.on(); await C.sync(); assert.equal(Object.keys(C.projects()).length,0);
 C.put('현장',9999);await C.sync();await A.sync();assert.equal(L(A.projects(),'현장'),3333);console.log('PASS employee isolation');
 A.put('현장',4444);B.put('현장',5555);await A.sync();await B.sync();await A.sync();
 assert.deepEqual(Object.values(A.projects()).map(v=>v.state.chain.faces[0].L).sort(),[4444,5555]);console.log('PASS conflicting manual measurements both kept');
 offline=true;A.put('오프라인',6666);await A.sync();assert.equal(L(A.projects(),'오프라인'),6666);
 offline=false;await A.sync();await B.sync();assert.equal(L(B.projects(),'오프라인'),6666);console.log('PASS offline retry');
 A.put('재시도',7777);forceConflict=true;await A.sync();await B.sync();assert.equal(L(B.projects(),'재시도'),7777);console.log('PASS stale revision retried');
 A.put('동시',8888);beforePut=()=>A.put('동시',8889);await A.sync();assert.equal(L(A.projects(),'동시'),8889);await A.sync();await B.sync();assert.equal(L(B.projects(),'동시'),8889);console.log('PASS measurements saved during request retained');
 A.del('재시도');await A.sync();await B.sync();assert.equal(B.projects()['재시도'],undefined);console.log('PASS explicit deletion propagated');
 let edit=A.record('현장',3025).state;edit.calSource={eventId:'event-a',screen:0,planned:{W:3000,H:2000,pitch:2.5},from:'2026-12-28',to:'2026-12-28'};
 A.setActive(edit);await A.schedule(true);scheduleSize=3200;await A.schedule(true);
 assert.equal(A.active().chain.faces[0].L,3025);assert.match(A.notice(),/변경/);console.log('PASS calendar update not applied to actual measurement');
 A.switchTo('B');assert.equal(Object.keys(A.projects()).length,0);console.log('PASS local employee scopes are separate');
})().catch(e=>{console.error(e);process.exitCode=1;});
