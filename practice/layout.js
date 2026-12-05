'use strict';
// ペイン幅のドラッグ調整・一覧の開閉。設定は records.js の storage（検証モードではメモリのみ）に保存。
(()=>{
  const store=typeof storage!=='undefined'?storage:null,app=$('app'),review=$('review'),rs=document.documentElement.style;
  const get=k=>{try{return store?.getItem(k);}catch{return null;}},put=(k,v)=>{try{store?.setItem(k,v);}catch{}};
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const savedList=Number(get('layout-list')),savedMain=Number(get('layout-main'));
  if(savedList>=160)rs.setProperty('--list-w',clamp(savedList,160,460)+'px');
  if(savedMain>=25&&savedMain<=75)rs.setProperty('--center',savedMain+'%');
  const setList=px=>{px=clamp(px,160,460);rs.setProperty('--list-w',px+'px');put('layout-list',String(Math.round(px)));};
  const setMain=pct=>{pct=clamp(pct,25,75);rs.setProperty('--center',pct.toFixed(1)+'%');put('layout-main',pct.toFixed(1));};
  function drag(handle,fn,vertical=false){
    handle.addEventListener('pointerdown',e=>{e.preventDefault();handle.setPointerCapture(e.pointerId);document.body.classList.add(vertical?'dragging-row':'dragging');handle.classList.add('on');});
    handle.addEventListener('pointermove',e=>{if(handle.hasPointerCapture(e.pointerId))fn(vertical?e.clientY:e.clientX);});
    const end=e=>{document.body.classList.remove('dragging','dragging-row');handle.classList.remove('on');};
    handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end);handle.addEventListener('lostpointercapture',end);
  }
  drag($('split-list'),x=>setList(x-app.getBoundingClientRect().left));
  drag($('split-main'),x=>{const r=review.getBoundingClientRect();setMain((x-r.left)/r.width*100);});
  $('split-list').addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();setList($('pane-list').getBoundingClientRect().width+(e.key==='ArrowRight'?16:-16));});
  $('split-main').addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();const r=review.getBoundingClientRect();setMain(($('split-main').getBoundingClientRect().left-r.left+(e.key==='ArrowRight'?16:-16))/r.width*100);});
  const setEditor=pct=>{pct=clamp(pct,25,75);rs.setProperty('--editor-h',pct.toFixed(1)+'%');put('layout-editor',pct.toFixed(1));$('split-editor').setAttribute('aria-valuenow',pct.toFixed(1));};
  const savedEditor=Number(get('layout-editor'));if(savedEditor>=25&&savedEditor<=75)setEditor(savedEditor);
  drag($('split-editor'),y=>{const r=document.querySelector('.code-workspace').getBoundingClientRect();setEditor((y-r.top)/r.height*100);},true);
  $('split-editor').addEventListener('keydown',e=>{if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;e.preventDefault();const r=document.querySelector('.code-workspace').getBoundingClientRect();setEditor(($('split-editor').getBoundingClientRect().top-r.top+(e.key==='ArrowDown'?16:-16))/r.height*100);});
  $('toggle-list').onclick=()=>{const c=app.classList.toggle('collapsed');$('toggle-list').setAttribute('aria-expanded',String(!c));put('layout-collapsed',c?'1':'0');};
  if(get('layout-collapsed')==='1')$('toggle-list').click();
})();
