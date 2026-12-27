"use strict";
{
const $=i=>document.getElementById(i), DAY=864e5;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')?Date.parse(s+'T00:00:00Z')/DAY:NaN;
const iso=n=>new Date(n*DAY).toISOString().slice(0,10);
const today=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY};
const md=n=>{const d=new Date(n*DAY);return (d.getUTCMonth()+1)+'월 '+d.getUTCDate()+'일'};
const range=(a,b)=>md(a)+' ~ '+(iso(a).slice(0,7)===iso(b).slice(0,7)?new Date(b*DAY).getUTCDate()+'일':md(b));

/* 예측: 최근 6회 주기의 평균, 흔들린 정도만큼 범위를 넓힘 */
function predict(starts,usual){
  const s=[...starts].sort((a,b)=>a-b); if(!s.length) return null;
  const gaps=s.slice(1).map((v,i)=>v-s[i]).filter(g=>g>=15&&g<=60).slice(-6);
  const n=gaps.length, avg=n?gaps.reduce((a,b)=>a+b,0)/n:usual;
  const sd=n>1?Math.sqrt(gaps.reduce((a,g)=>a+(g-avg)**2,0)/(n-1)):0;
  const m=n<2?3:Math.min(7,Math.max(2,Math.ceil(sd)));
  const last=s[s.length-1];
  return {n,avg,windows:[1,2,3].map(k=>{const c=last+Math.round(avg*k),w=Math.min(9,m+k-1);return{from:c-w,to:c+w}})};
}
function words(ws){
  const t=today(), w=ws[0]; if(!w) return null;
  if(t<w.from) return [range(w.from,w.to),'다음 생리 시작 예상 범위예요. '+(w.from-t)+'일 뒤부터예요.'];
  if(t<=w.to) return [range(w.from,w.to),'지금이 시작 예상 범위예요.'];
  return ['예상보다 '+(t-w.to)+'일 지났어요',range(w.from,w.to)+' 사이로 예상했어요. 새 기록이 있으면 다시 계산돼요.'];
}


const KEY='our-calendar-v1';
let S={role:'',rows:[],usual:28,got:null}, edit=null, gone=null, broken=false;
const okRow=r=>r&&Number.isFinite(num(r.start))&&(!r.end||num(r.end)>=num(r.start));
const cleanRows=a=>(Array.isArray(a)?a:[]).filter(okRow).map((r,i)=>({id:String(r.id||'r'+i),start:r.start,end:r.end||'',memo:String(r.memo||'').slice(0,200)}));
const cleanWs=a=>(Array.isArray(a)?a:[]).map(w=>({from:num(w&&w[0]),to:num(w&&w[1])})).filter(w=>w.to>=w.from&&w.to-w.from<=30).slice(0,3);
const okUsual=v=>v>=20&&v<=45?Math.round(v):28;
try{const v=JSON.parse(localStorage.getItem(KEY)||'null'); if(v) S={role:v.role==='rec'||v.role==='view'?v.role:'',rows:cleanRows(v.rows),usual:okUsual(v.usual),got:Array.isArray(v.got)?v.got:null}}catch(e){broken=true}
const keep=next=>{try{localStorage.setItem(KEY,JSON.stringify(next));S=next;return true}catch(e){return false}};
const guess=()=>predict(S.rows.map(r=>num(r.start)),S.usual);
const wins=()=>S.role==='rec'?(guess()?.windows||[]):cleanWs(S.got);
let view=[new Date().getFullYear(),new Date().getMonth()];

function render(){
  const rec=S.role==='rec', ws=wins(), g=rec?guess():null, w=words(ws), t=today();
  $('pick').hidden=!!S.role; $('main').hidden=!S.role; $('swap').hidden=!S.role;
  $('mine').hidden=!rec; $('recv').hidden=S.role!=='view'; $('krec').hidden=!rec; $('main').classList.remove('solo');
  $('big').textContent=!S.role?'둘이 함께 보는 달력':w?w[0]:rec?'첫 시작일을 기록해 주세요':'아직 받은 예정일이 없어요';
  $('sub').textContent=!S.role?(broken?'저장된 데이터를 읽지 못했어요.':'기록은 이 폰에만 저장돼요.'):!w?(rec?'한 번만 기록해도 다음 예정일을 볼 수 있어요.':'상대가 보낸 링크를 열거나 붙여넣어 주세요.'):!rec&&t>ws[0].to?ws[0]&&range(ws[0].from,ws[0].to)+' 사이로 예상했어요. 상대에게 새 링크를 받아 주세요.':w[1];
  $('why').textContent=g?(g.n?'최근 '+g.n+'회 주기 평균 '+g.avg.toFixed(1)+'일 기준':'평소 주기 '+S.usual+'일 기준'):'';
  $('ics').hidden=!ws.some(x=>x.from>t);
  const [y,m]=view, first=Date.UTC(y,m,1)/DAY, len=new Date(Date.UTC(y,m+1,0)).getUTCDate();
  $('mon').textContent=y+'년 '+(m+1)+'월';
  let h=[...'일월화수목금토'].map(d=>'<span>'+d+'</span>').join('')+'<i></i>'.repeat(new Date(first*DAY).getUTCDay());
  for(let n=first;n<first+len;n++){
    const on=rec&&S.rows.some(r=>n>=num(r.start)&&n<=num(r.end||r.start)), exp=!on&&ws.some(x=>n>=x.from&&n<=x.to);
    h+=`<button class="day${on?' rec':''}${exp?' exp':''}${n===t?' now':''}" data-n="${n}" ${rec&&n<=t?'':'disabled'} aria-label="${md(n)}${n===t?', 오늘':''}${on?', 기록한 날':''}${exp?', 시작 예상 범위':''}">${n-first+1}</button>`;
  }
  $('cal').innerHTML=h;
  if(!rec) return;
  $('save').disabled=false; $('us').textContent=S.usual; $('less').disabled=S.usual<=20; $('more').disabled=S.usual>=45;
  $('send').disabled=!g; $('see').textContent=g?g.windows.map(x=>range(x.from,x.to)).join(', '):'기록을 추가하면 보낼 수 있어요.';
  const s=[...S.rows].sort((a,b)=>num(b.start)-num(a.start));
  $('list').innerHTML=s.map((r,i)=>`<li><div><b>${esc(r.start)}${r.end?' ~ '+esc(r.end.slice(5)):' (종료일 없음)'}</b><span class="note">${s[i+1]?'지난번 시작 후 '+(num(r.start)-num(s[i+1].start))+'일':'첫 기록'}${r.memo?' · '+esc(r.memo):''}</span></div><button data-e="${esc(r.id)}">수정</button><button data-d="${esc(r.id)}">삭제</button></li>`).join('')||'<li class="note">아직 기록이 없어요.</li>';
}
const put=(patch,ok,el='msg')=>{const y=keep({...S,...patch}); $(el).textContent=y?ok:'저장하지 못했어요. 폰 저장 공간이나 비공개 모드인지 확인해 주세요.'; render(); return y};
function reset(){edit=null;$('form').reset();$('ft').textContent='기록하기';$('cancel').hidden=true}

$('asrec').onclick=()=>{put({role:'rec'},'');try{navigator.storage?.persist?.().catch(()=>{})}catch(e){}};
$('asview').onclick=()=>put({role:'view'},'','rmsg');
$('swap').onclick=()=>{put({role:''},'');scrollTo(0,0)};
$('form').onsubmit=e=>{ e.preventDefault();
  const start=$('start').value,end=$('end').value,memo=$('memo').value.trim(),a=num(start),b=end?num(end):a;
  const bad=!Number.isFinite(a)?'시작일을 입력해 주세요.':a>today()||b>today()?'오늘까지의 날짜만 기록할 수 있어요.':b<a?'종료일이 시작일보다 빨라요.':b-a>14?'기간이 15일을 넘어요. 날짜를 확인해 주세요.':
    S.rows.some(r=>r.id!==edit&&a<=num(r.end||r.start)&&b>=num(r.start))?'이미 기록한 기간과 겹쳐요.':'';
  if(bad){$('msg').textContent=bad;return}
  const id=edit||'r'+Date.now();
  if(put({rows:S.rows.filter(r=>r.id!==id).concat({id,start,end,memo})},'저장했어요. 상대에게 보냈다면 새 예정일을 다시 보내 주세요.')){reset();gone=null;$('undo').hidden=true}
};
$('cancel').onclick=reset;
$('list').onclick=e=>{ const b=e.target.closest('button'), r=b&&S.rows.find(x=>x.id===(b.dataset.e||b.dataset.d)); if(!r) return;
  if(b.dataset.e){edit=r.id;$('start').value=r.start;$('end').value=r.end;$('memo').value=r.memo;$('ft').textContent='기록 수정';$('cancel').hidden=false;$('start').focus();return}
  if(put({rows:S.rows.filter(x=>x!==r)},'삭제했어요.')){gone=r;$('undo').hidden=false;if(edit===r.id)reset();$('undo').scrollIntoView({block:'center'})} };
$('undo').onclick=()=>{if(gone&&put({rows:S.rows.filter(r=>r.id!==gone.id).concat(gone)},'되돌렸어요.')){gone=null;$('undo').hidden=true}};
$('less').onclick=()=>put({usual:S.usual-1},''); $('more').onclick=()=>put({usual:S.usual+1},'');
$('cal').onclick=e=>{const b=e.target.closest('.day'); if(!b||b.disabled) return; const n=+b.dataset.n,a=num($('start').value);
  if(!$('end').value&&a<n&&n-a<=14) $('end').value=iso(n); else{$('start').value=iso(n);$('end').value=''}
  $('msg').textContent=$('tip').textContent='선택한 날짜를 아래 기록란에 넣었어요. 저장을 눌러 주세요.'};
const move=k=>{const d=new Date(view[0],view[1]+k,1);view=[d.getFullYear(),d.getMonth()];render()};
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
$('cur').onclick=()=>{view=[new Date().getFullYear(),new Date().getMonth()];render()};

/* 공유: 예상 범위만 주소의 # 뒤에 담음. # 뒤는 웹 서버로 전송되지 않음 */
const link=()=>location.href.split('#')[0]+'#f='+guess().windows.map(w=>iso(w.from)+'_'+iso(w.to)).join('.');
const parse=t=>{const m=/#f=([\d_.\-]+)/.exec(t||''); if(!m) return null; const a=m[1].split('.').map(x=>x.split('_')); return cleanWs(a).length?a.slice(0,3):null};
$('send').onclick=async()=>{ const url=link();
  try{ if(navigator.share){await navigator.share({title:'우리 달력',url});$('smsg').textContent='공유 창에서 고른 곳으로 보냈는지 확인해 주세요.'}
    else{await navigator.clipboard.writeText(url);$('smsg').textContent='링크를 복사했어요. 메신저에 붙여넣어 주세요.'}
  }catch(e){ $('smsg').textContent=e.name==='AbortError'?'보내기를 취소했어요.':'보내지 못했어요. 다시 시도해 주세요.' } };
function receive(text){ const got=parse(text); if(!got) return false;
  if(S.role==='rec'){$('smsg').textContent=$('tip').textContent='이 폰은 기록용이라 받은 링크를 적용하지 않았어요.';return true}
  if(put({role:'view',got},'새 예정일을 적용했어요.','rmsg')){const w=cleanWs(got)[0],d=new Date(w.from*DAY);view=[d.getUTCFullYear(),d.getUTCMonth()];render()} return true }
$('take').onclick=()=>{ if(receive($('paste').value)) $('paste').value=''; else $('rmsg').textContent='예정일 링크가 아니에요. 받은 링크 전체를 붙여넣어 주세요.' };
const fromHash=()=>{ if(!location.hash) return; const h=location.hash; history.replaceState(null,'',location.pathname+location.search); receive(h) };
addEventListener('hashchange',fromHash);

async function give(name,type,text,el){ const f=new File([text],name,{type});
  try{ if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});$(el).textContent='파일을 보냈어요.';return} }catch(e){ if(e.name==='AbortError'){$(el).textContent='취소했어요.';return} }
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);$(el).textContent='파일을 저장했어요. 다운로드한 파일을 열어 주세요.' }
const flat=n=>iso(n).replace(/-/g,'');
$('ics').onclick=()=>{ const stamp=new Date().toISOString().replace(/[-:]|\.\d+/g,'');
  const ev=wins().filter(w=>w.from>today()).flatMap((w,i)=>['BEGIN:VEVENT','UID:our-calendar-'+flat(w.from)+'-'+i+'@local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+flat(w.from),'DTEND;VALUE=DATE:'+flat(w.to+1),'SUMMARY:우리 달력','TRANSP:TRANSPARENT','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:우리 달력','TRIGGER:-PT15H','END:VALARM','END:VEVENT']);
  give('calendar.ics','text/calendar',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//our-calendar//KO',...ev,'END:VCALENDAR',''].join('\r\n'),'tip') };
$('bak').onclick=()=>give('calendar-backup.json','application/json',JSON.stringify({app:KEY,rows:S.rows,usual:S.usual}),'bmsg');
$('res').onclick=()=>$('file').click();
$('file').onchange=async()=>{ const f=$('file').files[0]; if(!f) return;
  try{const v=JSON.parse(await f.text()); if(v.app!==KEY) throw 0;
    const add=cleanRows(v.rows).filter(r=>!S.rows.some(x=>num(r.start)<=num(x.end||x.start)&&num(r.end||r.start)>=num(x.start))).map((r,i)=>({...r,id:'b'+Date.now()+'_'+i}));
    put({rows:S.rows.concat(add),usual:S.rows.length?S.usual:okUsual(v.usual)},add.length+'개 기록을 불러왔어요. 기존 기록은 그대로예요.','bmsg')
  }catch(e){$('bmsg').textContent='이 앱의 백업 파일이 아니에요.'} $('file').value='' };
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
render(); fromHash();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
}
