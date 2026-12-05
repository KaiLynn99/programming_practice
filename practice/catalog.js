'use strict';
const catalog=new Map();
const materialButtons=[...document.querySelectorAll('[data-file]')];
const materialNames=new Set(['problem.md','cases.json',...materialButtons.map(b=>b.dataset.file)]);
let questionVersion=0,materialVersion=0,folderVersion=0;
function hideMaterial(){materialVersion++;$('extra').hidden=true;$('material').textContent='';$('link').replaceChildren();}
function normalizeSearch(s){return s.normalize('NFKC').toLowerCase();}
async function describeItem(id,files){
  let meta={},error='';try{if(files.has('source.json'))meta=JSON.parse(await files.get('source.json').text());if(!meta||typeof meta!=='object'||Array.isArray(meta))throw Error('source');}catch{meta={};error='出典情報を読み取れません';}
  const title=typeof meta.title==='string'&&meta.title.trim()?meta.title:id;
  const search=normalizeSearch([id,title,meta.exam,meta.round,meta.question,meta.round&&`第${meta.round}回`,meta.question&&`第${meta.question}問`,...(Array.isArray(meta.concepts)?meta.concepts:[])].filter(Boolean).join(' '));
  return {title,meta,files,search,error};
}
function learnStatus(id,rows=getRecords().rows){
  const matches=rows.filter(r=>r.id===id);
  if(!matches.length)return['','記録なし'];
  const r=matches.reduce((x,y)=>Date.parse(y.end)>=Date.parse(x.end)?y:x);
  const truth=v=>v===true||v==='true',falsity=v=>v===false||v==='false';

  if(falsity(r.correct))return['wrong','誤答'];
  if(!truth(r.correct))return['','結果不明'];
  if(truth(r.hint))return['hint','ヒントあり'];
  if(!falsity(r.hint))return['','ヒント不明'];
  if(Number(r.target)>0&&Number(r.elapsed)>Number(r.target))return['slow','目標超過'];
  return['ok','独立正解'];
}
function updateList(){
  const selected=session?.id||'',terms=normalizeSearch($('search').value.trim()).split(/\s+/),nodes=[];
  let rows=[],recordError=false;try{const data=getRecords();rows=data.rows;recordError=data.errors.length>0;}catch{recordError=true;}
  const today=localDate(Date.now()),grouped=new Map();
  for(const row of rows){
    if(!grouped.has(row.id))grouped.set(row.id,[]);
    grouped.get(row.id).push(row);
  }
  const schedules=new Map([...catalog.keys()].map(id=>[id,scheduleFor(grouped.get(id)||[],today)]));
  renderFilters(schedules);
  if(schedules.has(selected)){
    const s=schedules.get(selected);
    $('schedule-title').textContent='復習スケジュール · '+reviewLabels[s.kind];
    $('schedule-title').dataset.kind=s.kind;fillSchedule($('schedule-data'),s);
  }
  const ordered=[...catalog].sort(([a],[b])=>schedules.get(a).kind-schedules.get(b).kind||schedules.get(a).delta-schedules.get(b).delta);
  for(const [id,item] of ordered){
    const schedule=schedules.get(id);
    if(reviewFilter!==null&&schedule.kind!==reviewFilter)continue;
    if(!terms.every(t=>item.search.includes(t)))continue;
    const [cls,label]=recordError?['','記録確認待ち']:learnStatus(id,rows),b=document.createElement('button');
    b.type='button';b.className='problem-item'+(id===selected?' active':'');b.dataset.id=id;b.setAttribute('aria-pressed',String(id===selected));
    const t=document.createElement('span');t.className='pi-title';t.textContent=item.title;
    const s=document.createElement('span');s.className='st '+cls;s.textContent=label;
    const m=document.createElement('span');m.className='pi-meta';m.textContent=[item.meta.round?`第${item.meta.round}回・第${item.meta.question??'?'}問`:'',id].filter(Boolean).join(' · ');
    const due=document.createElement('span');due.className='pi-due';due.dataset.kind=schedule.kind;
    due.textContent=reviewLabels[schedule.kind]+(schedule.kind===0?' · '+(-schedule.delta)+'日超過':schedule.kind===2?' · あと'+schedule.delta+'日':'');
    b.append(t,s,m,due);
    if($('list-dates').checked){
      const dates=document.createElement('span');dates.className='pi-dates';
      dates.textContent=schedule.fields.map(([label,value])=>label+'　'+value).join('\n');b.append(dates);
    }
    b.onclick=()=>startQuestion(id);nodes.push(b);
  }
  $('problem-list').replaceChildren(...nodes);
  $('count').textContent=`${catalog.size} 問`;$('status').textContent=`検索結果 ${nodes.length}問`;
}
// Existing materials use explicit Korean input/output labels, not alternating fences.
function renderProblem(text){
  const root=document.createDocumentFragment();
  const labels={'입력 설명':'入力条件','출력 설명':'出力条件','입출력 예':'入出力例','입출력 예 1':'入出力例 1','입출력 예 2':'入出力例 2'};
  const sections=[];let current={heading:'',lines:[]},fenced=false;
  for(const line of text.replace(/\r\n?/g,'\n').split('\n')){
    if(/^```/.test(line))fenced=!fenced;
    const match=!fenced&&line.match(/^#{1,6}\s+(.+)$/);
    if(match){sections.push(current);current={heading:match[1],lines:[]};}else current.lines.push(line);
  }
  sections.push(current);
  function plain(lines){
    if(!lines.length)return;
    // Separate the diagram from prose so only the diagram uses monospace.
    let buffer=[],diagram=false;
    const flush=()=>{if(!buffer.length)return;const pre=document.createElement('pre');pre.textContent=buffer.join('\n');if(diagram)pre.className='example';root.append(pre);buffer=[];};
    for(const line of lines){const isDiagram=/^\s*\*+\s*$/.test(line);if(isDiagram!==diagram){flush();diagram=isDiagram;}buffer.push(line);}flush();
  }
  function sample(name,lines){
    // Only structural blank separator lines are excluded; payload spaces and internal blank lines remain.
    if(lines[0]==='')lines=lines.slice(1);
    if(lines.at(-1)==='')lines=lines.slice(0,-1);
    if(/^```/.test(lines[0]||'')){lines=lines.slice(1);if(/^```/.test(lines.at(-1)||''))lines=lines.slice(0,-1);}
    const value=lines.join('\n'),fig=document.createElement('figure'),bar=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button'),pre=document.createElement('pre');
    fig.className='sample';bar.className='sample-bar';label.textContent=name;button.type='button';button.textContent='コピー';button.setAttribute('aria-label',name+'をコピー');
    button.onclick=async()=>{try{await navigator.clipboard.writeText(value);button.textContent='コピーしました';}catch{button.textContent='コピーできません';}setTimeout(()=>button.textContent='コピー',1500);};
    pre.className='example';pre.dataset.sample=name==='入力'?'input':'output';pre.textContent=value;bar.append(label,button);fig.append(bar,pre);return fig;
  }
  for(const section of sections){
    if(section.heading){const h=document.createElement('h3');h.textContent=labels[section.heading]||section.heading;root.append(h);}
    if(!/입출력 예|入出力例|sample|example/i.test(section.heading)){plain(section.lines);continue;}
    const blocks=[],before=[];let block=null,inFence=false;
    for(const line of section.lines){
      if(/^```/.test(line))inFence=!inFence;
      const label=!inFence&&/^(입력|출력|入力|出力|Input|Output)\s*$/i.exec(line);
      const source=!inFence&&/^(出典|출처)[:：]/.test(line);
      if(label){block={name:/입력|入力|input/i.test(label[1])?'入力':'出力',lines:[]};blocks.push(block);}
      else if(source){block=null;before.push(line);}
      else if(block)block.lines.push(line);else before.push(line);
    }
    if(blocks.length){const grid=document.createElement('div');grid.className='samples';for(const block of blocks)grid.append(sample(block.name,block.lines));root.append(grid);plain(before);}
    else plain(section.lines); // Unknown formats are preserved without invented input/output labels.
  }
  $('content').replaceChildren(root);
}
function hasUnsaved(){return session&&!session.saved&&($('code').value||session.pending);}
async function startQuestion(id='',force=false){
  if(!id||!catalog.has(id))return;
  if(!force&&session?.id===id)return;
  if(!force&&hasUnsaved()&&!confirm('問題を変更しますか？ 未保存のコードと結果は失われます。')){return;}
  const version=++questionVersion,item=catalog.get(id);hideMaterial();beginPractice(id,item);
  if(force){$('code').value='';$('stdin').value='';renderEditor();persistDraft();}
  $('review').hidden=false;$('empty').hidden=true;$('title').textContent=item.title;$('id').textContent=id;
  $('exam').textContent=[item.meta.exam,item.meta.round?`第${item.meta.round}回・第${item.meta.question??'?'}問`:''].filter(Boolean).join(' ｜ ');
  $('concepts').replaceChildren(...(Array.isArray(item.meta.concepts)?item.meta.concepts:[]).map(c=>{const span=document.createElement('span');span.textContent=c;return span;}));
  for(const b of materialButtons){b.disabled=!item.files.has(b.dataset.file);b.title=b.disabled?'未登録':'';const original=b.dataset.label||b.textContent;b.dataset.label=original;b.textContent=original+(b.disabled?'（未登録）':'');}
  $('content').textContent='読み込み中…';
  try{const text=await item.files.get('problem.md')?.text();if(version===questionVersion){if(text?.trim())renderProblem(text);else $('content').textContent='問題本文は未登録です。';}}
  catch{if(version===questionVersion)$('content').textContent='問題本文を読み込めません。';}
  updateList();if(item.error)$('status').textContent=item.error;
}
async function reveal(button){
  hideMaterial();const version=materialVersion,name=button.dataset.file,file=session?.item.files.get(name);if(!file)return;
  try{
    const text=await file.text();if(version!==materialVersion)return;
    if(name!=='source.json')markHint(name);
    $('label').textContent=button.dataset.label;$('material').textContent=text;$('extra').hidden=false;
    if(name==='source.json'){
      const note=document.createElement('p');note.className='muted';note.textContent='非公式教材です。既存のライセンス表示は第三者コンテンツすべての転載許可を保証しません。個人資料は公開しないでください。';$('link').append(note);


    }
  }catch{if(version===materialVersion)$('status').textContent='資料を読み込めません。形式を確認してください。';}
}
async function loadLocal(){
  if(hasUnsaved()&&!confirm('資料を再読込すると未保存の試行が終了します。続けますか？'))return;
  const version=++folderVersion;
  try{
    const response=await fetch('demo/catalog.json');if(!response.ok)throw Error(response.status);const entries=await response.json(),items=new Map();
    await Promise.all(entries.map(async entry=>{const files=new Map(entry.files.map(name=>[name,{text:async()=>{const r=await fetch(`demo/${encodeURIComponent(entry.id)}/${encodeURIComponent(name)}`);if(!r.ok)throw Error(r.status);return r.text();}}]));items.set(entry.id,await describeItem(entry.id,files));}));
    if(version!==folderVersion)return;endPractice();hideMaterial();questionVersion++;$('review').hidden=true;$('empty').hidden=false;catalog.clear();for(const [id,item] of [...items].sort((a,b)=>a[1].title.localeCompare(b[1].title,'ja')))catalog.set(id,item);updateList();
    if(catalog.size===1)startQuestion(catalog.keys().next().value);
  }catch{$('status').textContent=location.protocol==='file:'?'HTTP(S)で実習ページを開いてください。':'デモ教材を読み込めません。ページを再読み込みしてください。';$('count').textContent='読込エラー';}
}
$('files').onchange=async()=>{
  
  if(hasUnsaved()&&!confirm('資料を変更すると未保存の試行が終了します。続けますか？'))return;
  const version=++folderVersion,items=new Map();
  for(const file of $('files').files){const parts=file.webkitRelativePath.split('/'),id=parts.at(-2),name=parts.at(-1),path=parts.slice(0,-1).join('/');if(id?.startsWith('DEMO-')&&materialNames.has(name)){$('status').textContent='DEMO- は公開デモ専用のIDです。';return;}if(!/^[A-Z0-9][A-Z0-9_-]{0,79}$/.test(id)||!materialNames.has(name))continue;let item=items.get(id);if(!item){item={path,files:new Map()};items.set(id,item);}if(item.path!==path||item.files.has(name)){$('status').textContent='同じIDの資料が重複しています。';return;}item.files.set(name,file);}
  const next=new Map();for(const [id,item] of items)next.set(id,await describeItem(id,item.files));if(version!==folderVersion)return;
  endPractice();hideMaterial();questionVersion++;$('review').hidden=true;$('empty').hidden=false;catalog.clear();for(const entry of next)catalog.set(...entry);updateList();
};
$('search').oninput=updateList;$('refresh').onclick=loadLocal;$('close-material').onclick=hideMaterial;for(const button of materialButtons)button.onclick=()=>reveal(button);
loadLocal();
