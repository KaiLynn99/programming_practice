/* CSV remains compatible with the public ledger. Private details stay in JSON. */
'use strict';
const CSV_HEADER = 'record_id,supersedes_id,problem_id,round,solved_on,target_seconds,elapsed_seconds,correct,hint_used,next_review_on';
const RECORD_PREFIX = 'practice-submission:';
// 公開済み回数の続きだけをビルド時に設定。学習記録には取り込まない。
const TEST_MODE = new URLSearchParams(location.search).get('test') === '1';
const memoryStorage = new Map();
const memory = {
  get length(){return memoryStorage.size;}, key:i=>[...memoryStorage.keys()][i],
  getItem:k=>memoryStorage.get(k)??null, setItem:(k,v)=>memoryStorage.set(k,String(v)), removeItem:k=>memoryStorage.delete(k)
};
const namespace='programming_practice:workbench:v1:';
function diskKeys(){
  return Object.keys(localStorage).filter(key=>key.startsWith(namespace)).map(key=>key.slice(namespace.length));
}
function storageKeys(){return Array.from(new Set([...memoryStorage.keys(),...diskKeys()]));}
const storage=TEST_MODE?memory:{
  get length(){return storageKeys().length;},key:i=>storageKeys()[i],
  getItem:k=>memory.getItem(k)??localStorage.getItem(namespace+k),
  setItem(k,v){
    const privateDraft=k.startsWith('practice-draft:');
    const tabRecord=k.startsWith(RECORD_PREFIX)&&!document.getElementById('retain').checked;
    if(privateDraft||tabRecord)memory.setItem(k,v);
    else localStorage.setItem(namespace+k,String(v));
  },
  removeItem(k){memory.removeItem(k);localStorage.removeItem(namespace+k);}
};
if(TEST_MODE) window.testStorage=storage;
function validRecord(r){
  return r&&typeof r.id==='string'&&r.id.length>0&&Number.isInteger(r.round)&&r.round>=0&&
    typeof r.key==='string'&&r.key.length>0&&typeof r.end==='string'&&Number.isFinite(Date.parse(r.end));
}
function sameRecord(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameRecord(a[k],b[k]));
}
function restorePlan(backup){
  if(backup?.version!==4||!Array.isArray(backup.records)||!backup.raw||typeof backup.raw!=='object'||Array.isArray(backup.raw))
    throw Error('個人バックアップ（version 4）を選んでください。');
  const local=getRecords();
  if(local.errors.length)throw Error('既存記録に読取不能な項目があります。個人JSONを保管して確認してください。');
  const keys=new Map(local.rows.map(r=>[r.key,r]));
  const slot=r=>JSON.stringify([r.id,r.round]);
  const rounds=new Set(local.rows.map(slot));
  const rawKeys=new Set(Object.keys(backup.raw));
  const plan={add:[],duplicates:0,conflicts:0,invalid:0};
  for(const row of backup.records){
    if(!validRecord(row)){plan.invalid++;continue;}
    const key=RECORD_PREFIX+row.key,raw=backup.raw[key];
    rawKeys.delete(key);
    try{if(typeof raw!=='string'||!sameRecord(JSON.parse(raw),row))throw Error();}
    catch{plan.invalid++;continue;}
    if(keys.has(row.key)){
      if(sameRecord(keys.get(row.key),row))plan.duplicates++;else plan.conflicts++;
    }else if(rounds.has(slot(row))||storage.getItem(key)!==null){plan.conflicts++;}
    else{plan.add.push({key,raw});keys.set(row.key,row);rounds.add(slot(row));}
  }
  plan.invalid+=rawKeys.size;
  return plan;
}
function getRecords() {
  const rows=[], errors=[];
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(!key.startsWith(RECORD_PREFIX))continue;
    try{
      const r=JSON.parse(storage.getItem(key));
      if(!validRecord(r))throw Error('invalid');
      rows.push(r);
    }catch{errors.push(key);}
  }
  return {rows:rows.sort((a,b)=>a.end.localeCompare(b.end)),errors};
}
function nextRound(id,rows){return Math.max((KNOWN_NEXT_ROUND[id]??0)-1,...rows.filter(r=>r.id===id).map(r=>r.round))+1;}
function localDate(date){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date(date));}
function csvCell(value){const s=String(value??'');return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;}
function recordsCSV(rows){return [CSV_HEADER,...rows.map(r=>[r.key,'',r.id,r.round,localDate(r.end),r.target,r.elapsed,r.correct,r.hint,r.next_review_on||''].map(csvCell).join(',')),''].join('\r\n');}
function downloadFile(name,text,type){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
