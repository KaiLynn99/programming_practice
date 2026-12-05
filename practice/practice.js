'use strict';
let session=null, activeRun=null;
function sessionSeconds(s=session){return s?Math.max(1,Math.round((s.elapsedMs+(s.runningSince===null?0:performance.now()-s.runningSince))/1000)):0;}
function pauseClock(s){if(s.runningSince!==null){s.elapsedMs+=performance.now()-s.runningSince;s.runningSince=null;}}
function targetSeconds(){const v=$('target').value;return v&&Number.isInteger(Number(v))&&Number(v)>0?Number(v):'';}
function timeLabel(seconds){return `${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`;}
function clock(){if(session)$('clock').textContent=`経過 ${timeLabel(sessionSeconds())} · 目標 ${targetSeconds()?timeLabel(targetSeconds()):'未設定'}${session.runningSince===null?' · 計時停止':''}`;}
setInterval(clock,500);
function stopExecution(){if(activeRun){activeRun.cancelled=true;activeRun.cancel?.();$('result').textContent='停止しました。記録は保存していません。';}}
function endPractice(){stopExecution();session=null;}
function beginPractice(id,item){
  endPractice();session={id,item,key:'RUN-'+crypto.randomUUID(),start:new Date().toISOString(),elapsedMs:0,runningSince:performance.now(),hint:false,explanation:false,answer:false,firstWrong:null,saved:false,pending:null};
  $('hint').disabled=false;$('hint').checked=false;$('assistance').textContent='解説未閲覧';
  $('target').value=item.meta?.target_seconds??'';$('next-review').value='';syncDateButton();
  $('code').readOnly=false;$('code').value='';$('stdin').value='';
  if($('autosave').checked){try{const draft=JSON.parse(storage.getItem('practice-draft:'+id));if(draft){$('code').value=draft.code||'';$('stdin').value=draft.input||'';}}catch{}}
  $('output-mode').textContent='実行結果';$('result-more').hidden=true;fullOutput='';$('result').textContent='コードを入力して実行してください。';$('score').textContent='まだ採点していません';$('target-result').textContent='目標判定待ち';$('test-results').replaceChildren();$('runtime-status').textContent='準備完了';
  renderEditor();updatePreview();clock();updateControls();
}
function updateControls(){const busy=!!activeRun,valid=!!session;for(const name of ['run','grade'])$(name).disabled=busy||!valid||session.saved;$('stop').disabled=!busy;$('save').disabled=busy||!session?.pending||session.saved;$('code').readOnly=busy||!!session?.saved;}
function markHint(name='hint'){
  if(!session||session.saved)return;session.hint=true;if(name==='explanation.md')session.explanation=true;if(name==='answer.py')session.answer=true;
  $('hint').checked=true;$('hint').disabled=true;$('assistance').textContent=session.explanation?'解説閲覧済み':session.answer?'正答閲覧済み':'ヒント使用済み';updatePreview();
}
function persistDraft(){if(!session||!$('autosave').checked)return;try{storage.setItem('practice-draft:'+session.id,JSON.stringify({code:$('code').value,input:$('stdin').value}));}catch{$('saved-status').textContent='下書きを保存できません。空き容量・ブラウザー設定を確認してください。';}}
window.codeChanged=()=>{if(!session)return;if(!session.saved){session.pending=null;if(session.runningSince===null)session.runningSince=performance.now();$('score').textContent='コード変更後は再採点してください';updatePreview();updateControls();}persistDraft();};
$('stdin').addEventListener('input',persistDraft);
function updatePreview(){
  const s=session;if(!s)return;
  if(s.saved){$('record-preview').textContent='この試行は保存済みです。次は「もう一度解く」で開始してください。';return;}
  if(!s.pending){$('record-preview').textContent='採点後に結果を確認して保存できます。自動保存はしません。';return;}
  const p=s.pending,independent=p.correct&&!s.hint,target=targetSeconds();
  $('record-preview').textContent=`未保存 · ${p.correct?'正解':'不正解'} · ${p.score}/100 · ${s.hint?'ヒントあり':'ヒントなし'} · ${independent?'独立正解':'独立正解ではありません'} · ${p.elapsed}秒`;
  $('target-result').textContent=target?(independent&&p.elapsed<=target?'目標達成':p.elapsed>target?`目標より ${p.elapsed-target}秒超過`:'独立正解の条件未達'):'目標未設定';
}
async function gradingCases(current){
  const file=current.item.files.get('cases.json');if(!file)throw Error('テストケースは未登録です。cases.json を追加してください。');
  const cases=JSON.parse(await file.text());
  if(!Array.isArray(cases)||!cases.length||cases.length>200||!cases.every(c=>c&&typeof c.input==='string'&&typeof c.expected==='string'))throw Error('cases.json の形式が不正です（最大200ケース）。');
  return cases;
}
const OUT_LINES=16,OUT_CHARS=2000;let fullOutput='';
function outputPreview(text){return text.split('\n').slice(0,OUT_LINES).join('\n').slice(0,OUT_CHARS);}
function showOutput(text){
  fullOutput=text;const preview=outputPreview(text),more=$('result-more');
  $('result').textContent=preview;more.hidden=preview===text;more.dataset.open='';more.textContent='長い出力を省略しています · 全文を表示';
}
$('result-more').onclick=()=>{const m=$('result-more'),open=m.dataset.open==='1';m.dataset.open=open?'':'1';$('result').textContent=open?outputPreview(fullOutput):fullOutput;m.textContent=open?'長い出力を省略しています · 全文を表示':'折りたたむ';};
function showCase(detail){
  const box=document.createElement('details');box.className='case';
  const summary=document.createElement('summary'),badge=document.createElement('span');badge.className=detail.pass?'pass':'fail';badge.textContent=detail.pass?'PASS':'FAIL';summary.append(badge,`  ${detail.index+1} · ${detail.label}  —  実行 ${detail.run_ms} ms / 準備 ${detail.load_ms} ms`);
  const body=document.createElement('pre'),note=detail.note||'期待する出力と一致しました。',long=note.length>1500||note.split('\n').length>30,short=long?note.split('\n').slice(0,30).join('\n').slice(0,1500)+'\n…（省略）':note;
  body.textContent=short;box.append(summary,body);
  if(long){const more=document.createElement('button');more.type='button';more.textContent='全文を表示';let open=false;more.onclick=()=>{open=!open;body.textContent=open?note:short;more.textContent=open?'折りたたむ':'全文を表示';};box.append(more);}
  $('test-results').append(box);
}
async function processCode(grade){
  if(activeRun||!session||session.saved)return;
  const current=session,code=$('code').value,submitted=new Date().toISOString(),elapsed=sessionSeconds(current);
  const job={cancelled:false,cancel:null};activeRun=job;updateControls();$('output-mode').textContent=grade?'自動採点の結果':'標準入力での実行結果';
  if(grade){pauseClock(current);current.pending=null;$('test-results').replaceChildren();$('score').textContent='採点中…';updatePreview();}
  $('result').textContent=grade?'各ケースを独立したPython環境で実行します。':'実行中…';
  $('result-more').hidden=true;$('result').scrollTop=0;$('result').scrollLeft=0;
  try{
    const cases=grade?await gradingCases(current):[{input:$('stdin').value}];
    const details=[];let passed=0;
    for(const [i,c] of cases.entries()){
      if(job.cancelled||session!==current)return;
      const run=executePython(code,c.input,phase=>{if(session===current)$('runtime-status').textContent=phase;});job.cancel=run.cancel;
      const result=await run.promise;
      if(session!==current)return;
      if(job.cancelled||result.kind==='cancelled'){$('result').textContent='停止しました。記録は保存していません。';return;}
      $('runtime-status').textContent=`準備 ${result.load_ms} ms · 実行 ${result.run_ms} ms`;
      const labels={syntax:'構文エラー',runtime:'実行エラー',timeout:'時間超過','output-limit':'出力上限','runtime-load':'起動エラー'};
      if(!grade){
        if(result.kind==='runtime'&&result.error?.includes('EOFError'))result.error='標準入力が不足しています。input() に渡す値を標準入力欄に入力してください。\n\n'+result.error;
        showOutput(((result.output||'')+(result.error?'\n'+(labels[result.kind]||'標準エラー出力')+'\n'+result.error:''))||'（出力なし）');
        return;
      }
      const pass=!!result.ok&&normalizeOutput(result.output)===normalizeOutput(c.expected);if(pass)passed++;
      const d={index:i,label:c.label||'自作',pass,kind:result.kind,load_ms:result.load_ms,run_ms:result.run_ms,note:pass?'':result.ok?firstDifference(c.expected,result.output):(labels[result.kind]||'エラー')+'\n'+result.error};details.push(d);showCase(d);
      $('score').textContent=`採点中 ${i+1} / ${cases.length}`;
      $('result').textContent=`採点中 ${i+1} / ${cases.length}\n`+details.map(d=>`ケース ${d.index+1}: ${d.pass?'PASS':'FAIL'}`).join('\n');
      if(!pass&&current.firstWrong===null)current.firstWrong=code;
    }
    current.pending={end:submitted,elapsed,score:Math.round(100*passed/cases.length),correct:passed===cases.length,code,details};
    $('score').textContent=`${current.pending.score} / 100 · ${passed} / ${cases.length} PASS`;
    $('result').textContent=`採点完了：${current.pending.score} / 100 · ${passed} / ${cases.length} PASS\n`
      +details.map(d=>`ケース ${d.index+1}: ${d.pass?'PASS':'FAIL'}`).join('\n')
      +'\n\n詳細は下の「テスト結果」を確認してください。\n標準入力の値だけで試す場合は「実行」を押してください。';
    updatePreview();
  }catch(e){if(session===current){$('result').textContent=String(e);$('score').textContent='採点できませんでした';}}
  finally{
    if(activeRun===job)activeRun=null;
    if(session===current&&!current.pending&&!current.saved&&current.runningSince===null)current.runningSince=performance.now();
    if(session===current&&grade&&!current.pending)$('score').textContent='未完了 · 記録なし';
    updateControls();clock();
  }
}
function saveCurrent(){
  const s=session;if(!s?.pending||s.saved||activeRun)return;
  if(!$('target').checkValidity()||!$('next-review').checkValidity()){ $('record-preview').textContent='目標秒数・復習日を確認してください。';return;}
  const p=s.pending,next=$('next-review').value;
  if(next&&next<localDate(p.end)){$('record-preview').textContent='復習日は実施日以降を指定してください。';return;}
  try{
    const {rows,errors}=getRecords();if(errors.length)throw Error('既存記録に読み取り不能な項目があります。上書きせずJSONで退避し、確認してください。');
    if(storage.getItem(RECORD_PREFIX+s.key)){s.saved=true;updatePreview();updateControls();return;}
    const record={key:s.key,id:s.id,round:nextRound(s.id,rows),start:s.start,end:p.end,elapsed:p.elapsed,target:targetSeconds(),correct:p.correct,hint:s.hint,independent:p.correct&&!s.hint,explanation_viewed:s.explanation,answer_viewed:s.answer,score:p.score,code:p.code,first_wrong_code:s.firstWrong,improved_code:s.firstWrong!==null&&s.firstWrong!==p.code?p.code:null,next_review_on:next,details:p.details};
    storage.setItem(RECORD_PREFIX+s.key,JSON.stringify(record));s.saved=true;pauseClock(s);$('hint').disabled=true;updatePreview();updateControls();showSavedCount();updateList();
  }catch(e){$('record-preview').textContent='保存できませんでした：'+e.message;}
}
function showSavedCount(){try{const {rows,errors}=getRecords();$('saved-status').textContent=`この実習で参照できる記録：${rows.length}件。${errors.length?'読取不能 '+errors.length+'件。':''}過去の公開CSVとは自動統合しません。`;}catch{$('saved-status').textContent='ブラウザー保存が利用できません。';}}
$('run').onclick=()=>processCode(false);$('grade').onclick=()=>processCode(true);$('stop').onclick=stopExecution;$('save').onclick=saveCurrent;$('hint').onchange=()=>markHint();
$('target').oninput=()=>{clock();updatePreview();};
$('reset').onclick=()=>{if(confirm('コードと未保存の結果を初期化して、計時を再開始しますか？'))startQuestion(session?.id,true);};
$('restart').onclick=()=>{if(confirm('新しい試行を開始しますか？ 未保存の結果は失われます。'))startQuestion(session?.id,true);};
$('backup').onclick=()=>{try{const raw={};for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k.startsWith(RECORD_PREFIX))raw[k]=storage.getItem(k);}downloadFile('private-submissions-'+localDate(new Date())+'.json',JSON.stringify({version:4,records:getRecords().rows,raw},null,2),'application/json');}catch(e){$('saved-status').textContent=String(e);}};
let importBackup=null,importGeneration=0;
function importSummary(plan){
  return '追加 '+plan.add.length+'件 · 重複 '+plan.duplicates+'件 · 競合 '+plan.conflicts+'件 · 読取不能 '+plan.invalid+'件';
}
$('restore-file').onchange=async()=>{
  const version=++importGeneration,file=$('restore-file').files[0];
  importBackup=null;$('restore-approve').disabled=true;$('restore-status').textContent='';
  if(!file)return;
  try{
    const backup=JSON.parse(await file.text());
    if(version!==importGeneration)return;
    const plan=restorePlan(backup);importBackup=backup;
    $('restore-status').textContent=importSummary(plan);
    $('restore-approve').disabled=!plan.add.length;
  }catch(e){if(version===importGeneration)$('restore-status').textContent='読み込めません：'+e.message;}
};
$('restore-approve').onclick=async()=>{
  const backup=importBackup;if(!backup)return;
  $('restore-approve').disabled=true;$('restore-file').disabled=true;
  let added=0;
  try{
    await navigator.locks.request('programming-practice-json-restore',()=>{
      const plan=restorePlan(backup);
      for(const {key,raw} of plan.add){
        if(storage.getItem(key)!==null)continue;
        storage.setItem(key,raw);added++;
      }
      $('restore-status').textContent='復元完了 '+added+'件 · 重複 '+plan.duplicates+'件 · 競合 '+plan.conflicts+'件 · 読取不能 '+plan.invalid+'件';
    });
  }catch(e){$('restore-status').textContent=added+'件追加後に停止：'+e.message+' ファイルを再選択して再開できます。';}
  finally{importBackup=null;$('restore-file').value='';$('restore-file').disabled=false;showSavedCount();updateList();}
};
$('export').onclick=()=>{try{const {rows,errors}=getRecords();if(errors.length)throw Error('読み取り不能な記録があります。JSONを保存して確認してください。');downloadFile('review_log_new.csv','\ufeff'+recordsCSV(rows),'text/csv;charset=utf-8');}catch(e){$('saved-status').textContent=String(e);}};
$('autosave').onchange=()=>{try{storage.setItem('practice-autosave',String($('autosave').checked));persistDraft();}catch{$('saved-status').textContent='保存設定を更新できません。';}};
$('clear-drafts').onclick=()=>{if(!confirm('保存した下書きだけを削除しますか？ 承認済み学習記録は残ります。'))return;const keys=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k.startsWith('practice-draft:'))keys.push(k);}keys.forEach(k=>storage.removeItem(k));$('autosave').checked=false;storage.setItem('practice-autosave','false');$('saved-status').textContent='下書きを削除し、自動保存をOFFにしました。';};
$('theme').onclick=()=>{const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;$('theme').textContent=theme==='dark'?'ライトモード':'ダークモード';try{storage.setItem('practice-theme',theme);}catch{}};
try{$('autosave').checked=storage.getItem('practice-autosave')==='true';if(storage.getItem('practice-theme')==='dark'){$('theme').click();}}catch{}
$('test-banner').hidden=!TEST_MODE;showSavedCount();
window.addEventListener('beforeunload',e=>{if(session&&!session.saved&&($('code').value||session.pending)){e.preventDefault();e.returnValue='';}});
