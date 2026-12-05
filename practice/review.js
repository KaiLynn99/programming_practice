'use strict';
const reviewLabels=['期限超過','今日の復習','復習予定','未設定'];
let reviewFilter=null;
const dayMs=86400000;
function dayNumber(iso){
  if(typeof iso!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(iso))return NaN;
  const time=Date.parse(iso+'T00:00:00Z');
  return Number.isFinite(time)&&new Date(time).toISOString().startsWith(iso+'T')?time/dayMs:NaN;
}
function isoDay(n){return new Date(n*dayMs).toISOString().slice(0,10);}
function scheduleFor(rows,today){
  const ordered=rows.slice().sort((a,b)=>Date.parse(a.end)-Date.parse(b.end)||a.round-b.round);
  const first=ordered[0],last=ordered.at(-1);
  const next=last?.next_review_on,delta=dayNumber(next)-dayNumber(today);
  const kind=!Number.isFinite(delta)?3:delta<0?0:delta===0?1:2;
  return {kind,delta,fields:[
    ['初回学習日',first?localDate(first.end):'—'],['最終学習日',last?localDate(last.end):'—'],
    ['最終学習から',last?(dayNumber(today)-dayNumber(localDate(last.end)))+'日':'—'],
    ['次回復習日',kind===3?'未設定':next],['復習まで',kind===3?'—':Math.max(0,delta)+'日'],
    ['期限超過日数',kind===3?'—':Math.max(0,-delta)+'日']]};
}
function fillSchedule(el,schedule){
  el.replaceChildren();
  for(const [name,value] of schedule.fields){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=name;dd.textContent=value;el.append(dt,dd);
  }
}
function renderFilters(schedules){
  const counts=[0,0,0,0];
  for(const s of schedules.values())counts[s.kind]++;
  const bar=$('review-filters');
  if(!bar.children.length)reviewLabels.forEach((label,i)=>{
    const btn=document.createElement('button');btn.dataset.kind=i;
    btn.onclick=()=>{reviewFilter=reviewFilter===i?null:i;updateList();};bar.append(btn);
  });
  [...bar.children].forEach((b,i)=>{
    b.textContent=reviewLabels[i]+' '+counts[i]+'問';b.setAttribute('aria-pressed',String(i===reviewFilter));
  });
}
$('list-dates').onchange=()=>updateList();
let lastDay=localDate(Date.now());
function checkReviewDay(){
  const today=localDate(Date.now());
  if(lastDay!==today){lastDay=today;updateList();if(!$('calendar').hidden)drawMonth();}
}
setInterval(checkReviewDay,30000);
window.addEventListener('focus',checkReviewDay);
window.addEventListener('storage',e=>{if(!TEST_MODE&&(!e.key||e.key.startsWith(namespace+RECORD_PREFIX))){updateList();showSavedCount();}});

let monthStart;
function syncDateButton(){
  const v=$('next-review').value;
  $('choose-date').textContent=v?v.split('-').map(Number).map((n,i)=>n+['年','月','日'][i]).join(''):'未設定';
  $('calendar').hidden=true;$('choose-date').setAttribute('aria-expanded','false');
}
function selectDate(v){$('next-review').value=v;syncDateButton();$('choose-date').focus();}
function drawMonth(){
  const year=monthStart.getUTCFullYear(),month=monthStart.getUTCMonth();
  $('month').textContent=year+'年'+(month+1)+'月';
  const days=$('days');days.replaceChildren();
  for(const text of '日月火水木金土'){const label=document.createElement('span');label.textContent=text;days.append(label);}
  const today=localDate(Date.now());
  for(let d=1;d<=new Date(Date.UTC(year,month+1,0)).getUTCDate();d++){
    const iso=isoDay(Date.UTC(year,month,d)/dayMs),b=document.createElement('button');
    if(d===1)b.style.gridColumnStart=monthStart.getUTCDay()+1;
    b.textContent=d;b.setAttribute('aria-label',year+'年'+(month+1)+'月'+d+'日');
    b.setAttribute('aria-pressed',String(iso===$('next-review').value));
    if(iso===today)b.setAttribute('aria-current','date');
    b.onclick=()=>selectDate(iso);days.append(b);
  }
}
$('choose-date').onclick=()=>{
  if(!$('calendar').hidden){syncDateButton();return;}
  const current=$('next-review').value||localDate(Date.now());
  monthStart=new Date(current.slice(0,7)+'-01T00:00:00Z');
  drawMonth();$('calendar').hidden=false;$('choose-date').setAttribute('aria-expanded','true');
};
for(const [id,step] of [['prev-month',-1],['next-month',1]])$(id).onclick=()=>{
  monthStart.setUTCMonth(monthStart.getUTCMonth()+step);drawMonth();
};
for(const offset of [1,3,7,14,30,0]){
  const b=document.createElement('button');b.textContent=offset===0?'未設定':offset===1?'明日':offset+'日後';
  b.onclick=()=>selectDate(offset?isoDay(dayNumber(localDate(Date.now()))+offset):'');
  $('quick-days').append(b);
}
$('calendar').onkeydown=e=>{if(e.key==='Escape'){syncDateButton();$('choose-date').focus();}};
