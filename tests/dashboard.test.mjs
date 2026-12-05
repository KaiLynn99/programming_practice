import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { buildModel, filterProblems, todaySeoul } from '../docs/model.js';
import { problemHref } from '../docs/problem-links.js';
import { smallFixture, serialize, problem, review } from './fixtures/synthetic.mjs';

// DOM/Canvas test double, not a browser-rendering test. Runs the actual UI module.
class Element {
  constructor(tag='div') {this.tag=tag;this.children=[];this.style={};this.attributes={};this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.clientWidth=390;this.clientHeight=240;this.checked=false;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;this.textContent='';}
  setAttribute(k,v){this.attributes[k]=v;}
  focus(){} scrollIntoView(){}
}
const flatten=e=>e.textContent+' '+e.children.map(flatten).join(' ');
async function harness(initial=smallFixture()) {
  let data=initial, fetchError=false;const nodes=new Map(), calls=[];
  const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
  get('detail').hidden=true;
  const ctx=new Proxy({},{get:(_,name)=>(...args)=>calls.push([name,...args]),set:()=>true});get('time-chart').getContext=()=>ctx;
  class Worker {
    postMessage(d){queueMicrotask(()=>{if(this.dead)return;try{if(d.type==='init'){this.model=buildModel(d.problems,d.reviews);this.onmessage({data:{type:'init',overview:this.model.overview,summaries:this.model.summaries}});}else{const h=this.model.histories.get(d.id);this.onmessage({data:{...d,total:h.length,history:h.slice(d.page*50,d.page*50+50),chart:h.slice(-200)}});}}catch(e){this.onmessage({data:{type:'error',message:e.message}});}});}
    terminate(){this.dead=true;}
  }
  const sandbox={document:{getElementById:get,createElement:tag=>new Element(tag)},Option:function(label,value){const e=new Element('option');e.textContent=label;e.value=value;return e;},Worker,URL,Intl,Date,Math,Number,Map,Set,Error,window:{devicePixelRatio:1},ResizeObserver:class{observe(){}},setTimeout:fn=>{fn();return 1;},clearTimeout(){},filterProblems,todaySeoul,problemHref,fetch:async url=>({ok:!fetchError,status:fetchError?404:200,text:async()=>url.includes('problems.csv')?data[0]:data[1]})};
  const code=readFileSync('docs/dashboard.js','utf8').replace(/^import .*\r?\n/gm,'').replaceAll('import.meta.url',"'http://localhost/dashboard.js'");
  vm.runInNewContext(code,sandbox);
  const settle=()=>new Promise(resolve=>setImmediate(resolve));await settle();
  return {get,calls,settle,setData:d=>{data=d;},fail:()=>{fetchError=true;},flatten};
}
test('UI uses CSV model, supports ID/concept/due search, selection and chart primitives',async()=>{
  const h=await harness();assert.match(h.get('status').textContent,/2問 \/ 4試行/);assert.match(flatten(h.get('metrics')),/3回/);
  h.get('search').value='TEST-001';h.get('search').oninput();assert.equal(h.get('problem-list').children.length,1);
  h.get('problem-list').children[0].onclick();await h.settle();
  assert.equal(h.get('detail').hidden,false);assert.match(flatten(h.get('detail-metrics')),/70.0%/);assert.match(flatten(h.get('detail-metrics')),/33.3%/);
  assert.match(flatten(h.get('history')),/不正解/);assert.match(flatten(h.get('history')),/あり/);
  assert.ok(h.calls.some(c=>c[0]==='arc'));assert.ok(h.calls.some(c=>c[0]==='strokeRect'));assert.ok(h.calls.some(c=>c[0]==='setLineDash'));
  assert.ok(h.calls.every(c=>c.slice(1).flat().every(v=>typeof v!=='number'||Number.isFinite(v))));
  h.get('search').value='';h.get('concept').value='関数';h.get('concept').onchange();assert.match(flatten(h.get('problem-list')),/TEST-002/);
  h.get('due').checked=true;h.get('due').onchange();assert.match(h.get('results-count').textContent,/0問/);
});
test('UI reload updates graphs automatically; network failure clears stale data',async()=>{
  const h=await harness();h.setData(serialize([problem()],[review({elapsed_seconds:'99'})]));await h.get('reload').onclick();await h.settle();assert.match(h.get('status').textContent,/1問 \/ 1試行/);
  h.get('problem-list').children[0].onclick();await h.settle();assert.match(flatten(h.get('detail-metrics')),/99秒/);
  h.fail();await h.get('reload').onclick();await h.settle();assert.match(h.get('status').textContent,/HTTP 404/);assert.equal(h.get('metrics').children.length,0);assert.equal(h.get('detail').hidden,true);
  h.get('search').oninput();assert.equal(h.get('problem-list').children.length,0);
});
test('UI empty and invalid CSV states contain no invented statistics',async()=>{
  const empty=await harness(serialize());assert.match(empty.get('status').textContent,/0問 \/ 0試行/);assert.match(flatten(empty.get('problem-list')),/まだありません/);
  const bad=await harness(['wrong\n','wrong\n']);assert.match(bad.get('status').textContent,/データエラー/);assert.equal(bad.get('metrics').children.length,0);
});
test('problem and history pagination stay bounded',async()=>{
  const p=Array.from({length:30},(_,i)=>problem({problem_id:`T-${i}`}));const r=Array.from({length:205},(_,i)=>review({record_id:`R-${i}`,problem_id:'T-0',round:String(i)}));
  const h=await harness(serialize(p,r));assert.equal(h.get('problem-list').children.length,25);h.get('next').onclick();assert.equal(h.get('problem-list').children.length,5);h.get('prev').onclick();h.get('problem-list').children[0].onclick();await h.settle();
  assert.equal(h.get('history').children[0].children[1].children.length,50);assert.match(h.get('history-page').textContent,/1 \/ 5/);h.get('history-next').onclick();await h.settle();assert.match(h.get('history-page').textContent,/2 \/ 5/);
});

test('real registration renders assisted phases, missing goals and answer-free link',async()=>{
  const h=await harness([readFileSync('data/problems.csv','utf8'),readFileSync('data/review_log.csv','utf8')]);
  assert.match(flatten(h.get('metrics')),/1920秒/);
  h.get('search').value='PY-LOOP-001';h.get('search').oninput();
  h.get('problem-list').children[0].onclick();await h.settle();
  assert.equal(h.get('problem-link').attributes.href,'./problems/PY-LOOP-001.html');
  assert.equal(h.get('problem-link').hidden,false);
  assert.match(flatten(h.get('history')),/再試行 1（解説・ヒントあり）/);
  assert.match(flatten(h.get('detail-metrics')),/独立再試行\s+0回\s+自力正解 0回/);
  assert.match(h.get('quality').textContent,/目標時間は未設定/);
  assert.equal(h.calls.filter(c=>c[0]==='arc').length,1);
  assert.ok(h.calls.some(c=>c[0]==='strokeRect'));
  assert.ok(h.calls.every(c=>c.slice(1).flat().every(v=>typeof v!=='number'||Number.isFinite(v))));
  h.get('search').value='';h.get('concept').value='繰り返し';h.get('concept').onchange();
  assert.match(flatten(h.get('problem-list')),/PY-LOOP-001/);
  h.get('due').checked=true;h.get('due').onchange();assert.match(h.get('results-count').textContent,/0問/);
});
