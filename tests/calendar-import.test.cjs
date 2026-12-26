// Run with: node tests/calendar-import.test.cjs
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname,'..','index.html'), 'utf8');
const script = html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'));
new Function(script); // whole script syntax
function slice(a,b) {
  const i=script.indexOf(a),j=script.indexOf(b,i);
  if(i<0||j<0) throw Error('Missing source section: '+a);
  return script.slice(i,j);
}
const subset = [
 "const clone = o => JSON.parse(JSON.stringify(o));",
 slice("const it = (s, c)","/* ---------- 공유 링크"),
 slice("const nNum =","function calDlg(html)"),
 slice("function buildFromEvent","window.addEventListener('beforeinstallprompt'")
].join("\n");
const stubs = "let answer=true,fail=false; const mem={}; const localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>{if(fail)throw Error('quota');mem[k]=v}};let calEvents=[];const confirm=()=>answer;const calDlg=()=>{};const esc=x=>String(x);const renderForm=()=>{},renderResults=()=>{};";
const cases = "\nfunction check(ok, label) { if (!ok) throw Error(label); results.push(label); }\nconst results = [];\nconst desc = (sizes)=> 'LED사이즈: '+sizes+'\\nLED피치: 2.5';\nconst a={id:'A',title:'LED 설치',start:'2026-12-18',end:'2026-12-20',description:desc('3000x2000 / 2800x1600')};\nconst b={id:'B',title:'LED 설치',start:'2027-01-06',end:'2027-01-07',description:desc('5000x3000 / 4600x2400')};\nconst rows=groupEvents([a,b,a]);check(rows.length===2 && rows[0].id==='B' && rows[1].id==='A','same title separated / duplicate ID dedup');\ncheck(rows[1].to==='2026-12-19' && rows[0].to==='2027-01-06','inclusive all-day dates');\ncheck(groupEvents([{...a,id:''},{...a,id:''}]).length===2,'missing IDs never merged');\ncheck(eventDateRange({start:'2026-12-18T09:00:00+09:00',end:'2026-12-19T00:00:00+09:00'}).to==='2026-12-18','midnight end exclusive');\ncalEvents=rows;\nstate=defaultState(); const original=normalizeState(defaultState()); original.projectName='LED 설치 (1개소)';original.chain.faces[0].L=7777;\nstoreProjects({'LED 설치 (1개소)':{state:original,savedAt:1}});\ncalPick(1);let p=loadProjects(true);check(Object.keys(p).length===3 && p['LED 설치 (1개소)'].state.chain.faces[0].L===7777,'legacy record preserved');\ncheck(state.chain.faces[0].L===3000 && state.calSource.eventId==='A','correct first event/screen');\nstate.chain.faces[0].L=3333;storeProjects({...p,[state.projectName]:{state:clone(state),savedAt:2}});\nconst oldState=clone(state), oldName=state.projectName;calPick(0);p=loadProjects(true);\ncheck(state.chain.faces[0].L===5000 && p[oldName].state.chain.faces[0].L===3333,'other event never overwrites measured screen');\nconst savedBefore=localStorage.getItem(LS_PROJ), activeBefore=JSON.stringify(state);answer=false;calPick(1);\ncheck(localStorage.getItem(LS_PROJ)===savedBefore && JSON.stringify(state)===activeBefore,'cancel writes nothing');\nanswer=true;calPick(1);p=loadProjects(true);check(p[oldName].state.chain.faces[0].L===3333 && state.projectName!==oldName,'same-event reimport saved as copy');\nstate.chain.faces[0].L=4444;calPick(0);p=loadProjects(true);\ncheck(Object.values(p).some(v=>v.state.projectName.includes('편집 백업') && v.state.chain.faces[0].L===4444),'unsaved measurement backed up');\ncalEvents=groupEvents([{id:'C',title:'단일',start:'2026-12-20',description:desc('1000x1000')}]);calPick(0);p=loadProjects(true);\ncheck(state.chain.faces[0].L===1000 && p[state.projectName].state.calSource.eventId==='C','single-screen saved with identity');\nconst active=JSON.stringify(state), stored=localStorage.getItem(LS_PROJ);fail=true;calPick(0);fail=false;\ncheck(JSON.stringify(state)===active && localStorage.getItem(LS_PROJ)===stored,'quota failure preserves state and records');\nlocalStorage.setItem(LS_PROJ,'broken');calPick(0);\ncheck(JSON.stringify(state)===active && localStorage.getItem(LS_PROJ)==='broken','unreadable old storage not overwritten');\nreturn results;";
const results = new Function(stubs + subset + cases)();
for (const result of results) console.log('PASS '+ result);
console.log(results.length+' passed');
