import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildModel, filterProblems } from '../docs/model.js';
import { problemHref } from '../docs/problem-links.js';
import { collectProblemPages, problemPage, problemSection } from '../scripts/problem-pages.mjs';
import { problem, review, serialize } from './fixtures/synthetic.mjs';

const model = () => buildModel(readFileSync('data/problems.csv','utf8'),readFileSync('data/review_log.csv','utf8'));
test('designated learning phases preserve times without claiming independent success', () => {
  const m=model(), h=m.histories.get('PY-LOOP-001'), s=m.summaries.find(p=>p.problem_id==='PY-LOOP-001');
  assert.equal(h.length,2);
  assert.deepEqual(h.map(r=>[r.solved_on,r.elapsed_seconds,r.correct,r.hint_used]),[
    ['2026-12-03','540','false','unknown'],['2026-12-03','540','true','true']]);
  assert.equal(h.reduce((sum,r)=>sum+Number(r.elapsed_seconds),0),1080);
  assert.ok(h.every(r=>r.target_seconds==='' && r.next_review_on===''));
  assert.equal(s.target_seconds,''); assert.equal(s.difficulty,'');
  assert.equal(s.targetMet,false); assert.equal(s.independentReviews,0);
  assert.equal(s.independentReviewSuccesses,0); assert.equal(s.independentReduction,null);
  assert.equal(filterProblems(m.summaries,{query:'PY-LOOP-001'}).length,1);
  assert.equal(filterProblems(m.summaries,{concept:'繰り返し'}).length,1);
  assert.equal(filterProblems(m.summaries,{due:true,today:'2026-12-03'}).length,0);
});
test('unspecified targets never become zero-second goals',()=>{
  const m=buildModel(...serialize([problem({target_seconds:'',difficulty:''})],[review({target_seconds:'',correct:'true'})]));
  assert.equal(m.summaries[0].targetMet,false);
  for(const v of ['0','-1','1.5','NaN']) assert.throws(()=>buildModel(...serialize([problem({target_seconds:v})],[])));
});
test('problem links and output exclude solutions, raw HTML, and unsafe destinations',()=>{
  assert.equal(problemHref('PY-LOOP-001'),'./problems/PY-LOOP-001.html');
  assert.equal(problemHref('toString'),null); assert.equal(problemHref('../solutions'),null);
  for(const p of ['01_python/07_loop/solutions.md','../problems.md','https://example.com/problems.md']) assert.throws(()=>problemSection('PY-LOOP-001',p));
  const pages=collectProblemPages(model()); assert.equal(pages.length,2);
  assert.match(pages[0].html,/問題本文は掲載していません/);
  assert.doesNotMatch(pages[0].html,/solutions\.md|sources\.md|540|1080|式の一般化/);
  assert.match(problemPage('TEST','<script>alert(1)</script>'),/&lt;script&gt;/);
});

test('designated independent success keeps its actual time and unknowns',()=>{
  const m=model(), [p]=filterProblems(m.summaries,{query:'奇数・偶数の分類と合計'});
  assert.equal(p.problem_id,'PY-LIST-001');
  assert.equal(p.registration_basis,'user_weak');
  assert.equal(p.attempts,1);
  assert.equal(p.independentCount,1);
  assert.equal(p.latest.solved_on,'2026-12-03');
  assert.equal(p.latest.elapsed_seconds,'840');
  assert.equal(p.latest.target_seconds,'300');
  assert.equal(p.targetMet,false);
  assert.equal(p.difficulty,'');
  assert.equal(p.latest.next_review_on,'');
  assert.equal(filterProblems(m.summaries,{query:'非公式模擬試験'}).length,2);
});
