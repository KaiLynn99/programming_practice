import { filterProblems, todaySeoul } from './model.js';
import { problemHref } from './problem-links.js';
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
let worker, summaries = [], overview, page = 0, conceptPage = 0, selected = '', historyPage = 0, chartRows = [], request = 0, loading = false;
const seconds = value => value ? `${value}秒` : '未計測';
const target = value => value ? `${value}秒` : '未設定';
const attemptLabel = r => +r.round === 0 ? '初回' : r.hint_used === 'true' ? `再試行 ${r.round}（解説・ヒントあり）` : r.hint_used === 'false' ? `独立再試行 ${r.round}` : `再試行 ${r.round}（支援不明）`;
const result = r => !r ? '未実施' : r.correct === 'true' ? '正解' : r.correct === 'false' ? '不正解' : '未判定';
const hint = r => r?.hint_used === 'true' ? 'あり' : r?.hint_used === 'false' ? 'なし' : '不明';
const percent = v => v === null ? '比較待ち' : `${v.toFixed(1)}%`;
function metric(label, value, note = '') { const n = el('div', undefined, 'metric'); n.append(el('small', label), el('strong', value), el('span', note)); return n; }
function table(headers, rows) { const t = el('table'), head = el('thead'), tr = el('tr'); for (const h of headers) { const th = el('th', h); th.scope = 'col'; tr.append(th); } head.append(tr); const body = el('tbody'); for (const row of rows) { const r = el('tr'); row.forEach(c => r.append(el('td', String(c)))); body.append(r); } t.append(head, body); return t; }
function bar(label, value, max, note) { const row = el('div', undefined, 'bar-row'), cap = el('div', undefined, 'bar-label'), track = el('div', undefined, 'bar-track'), fill = el('div', undefined, 'bar-fill'); cap.append(el('span', label), el('span', note)); fill.style.width = `${max ? value / max * 100 : 0}%`; track.append(fill); row.append(cap, track); return row; }
function setStatus(message, error = false) { $('status').textContent = message; $('status').className = error ? 'error' : ''; }
function renderOverview() {
  $('metrics').replaceChildren(metric('登録問題数', `${overview.registered}問`, `実施済み ${overview.practiced}問`), metric('累計試行', `${overview.total}回`, `うち再試行 ${overview.reviewCount}回（支援ありも含む）`), metric('計測済み学習時間', `${overview.seconds}秒`, `${(overview.seconds / 60).toFixed(1)}分 · 未計測 ${overview.unmeasured}回`), metric('最新の目標達成', `${summaries.filter(s => s.targetMet).length}問`, '正解・ヒントなし・時間内'));
  const concepts = [...new Set(summaries.flatMap(s => s.concepts.split('|')))].sort((a,b) => a.localeCompare(b, 'ja'));
  $('concept').replaceChildren(new Option('すべての概念', ''), ...concepts.map(c => new Option(c,c)));
  renderConcepts();
  const months = overview.months.slice(-24), max = Math.max(1, ...months.map(m => m.reviews));
  $('month-chart').replaceChildren(...(months.length ? months.map(m => bar(m.month, m.reviews, max, `${m.reviews}回`)) : [el('p', '再試行の記録はまだありません。', 'muted')]));
  $('month-table').replaceChildren(table(['年月', '初回を含む試行', '再試行（支援ありを含む）'], overview.months.map(m => [m.month,m.attempts,m.reviews])));
}
function renderConcepts() {
  if (!overview || loading) return;
  const all = overview.concepts, items = all.slice(conceptPage * 8, conceptPage * 8 + 8);
  $('concept-chart').replaceChildren(...(items.length ? items.map(c => bar(c.concept, c.known ? c.correct / c.known * 100 : 0, 100, `${c.known ? (c.correct / c.known * 100).toFixed(1)+'%' : '未判定'} (${c.correct}/${c.known}) · 自力正解 ${c.independent}回`)) : [el('p', '実際の記録が追加されると表示されます。', 'muted')]));
  $('concept-page').textContent = `${conceptPage + 1} / ${Math.max(1, Math.ceil(all.length/8))}`;
  $('concept-prev').disabled = conceptPage === 0; $('concept-next').disabled = (conceptPage+1)*8 >= all.length;
}
function renderList() {
  if (!overview || loading) return;
  const today = todaySeoul();
  const list = filterProblems(summaries, {query:$('search').value, concept:$('concept').value, due:$('due').checked, today});
  page = Math.min(page, Math.max(0, Math.ceil(list.length/25)-1));
  const scheduled = summaries.filter(s => s.next), overdue = scheduled.filter(s => s.next < today).length, dueToday = scheduled.filter(s => s.next === today).length;
  $('due-summary').textContent = `復習予定：期限超過 ${overdue}問 · 今日 ${dueToday}問 · 今後 ${scheduled.length-overdue-dueToday}問 ／ 日付未指定 ${summaries.length-scheduled.length}問`;
  $('results-count').textContent = `${list.length}問が見つかりました`;
  const buttons = list.slice(page*25,page*25+25).map(p => {
    const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed',String(selected===p.problem_id));
    b.append(el('strong',p.title),el('small',p.problem_id),el('span',p.concepts.split('|').join(' / ')),el('span',`${p.reviews}回再試行 · 最新 ${result(p.latest)}`),el('span',`次回 ${p.next || '未指定'}`));
    b.onclick = () => select(p.problem_id); return b;
  });
  $('problem-list').replaceChildren(...(buttons.length ? buttons : [el('p',summaries.length ? '条件に一致する問題がありません。' : '学習記録はまだありません。指定した誤答・弱点だけを追加します。','muted')]));
  $('page').textContent = `${page+1} / ${Math.max(1,Math.ceil(list.length/25))}`; $('prev').disabled = !page; $('next').disabled = (page+1)*25 >= list.length;
}
function select(id) {
  selected = id; historyPage = 0; const s = summaries.find(s => s.problem_id===id);
  $('detail').hidden = false; $('detail-title').textContent = s.title; $('detail-id').textContent = id;
  const types = {original:'独立した自作問題',official_public:'公式公開問題',restricted_concept:'公開制限あり・一般概念のみ'};
  $('source').textContent = `学習元：${s.learning_source} ／ ${s.platform} ／ ${types[s.source_type]} ／ 難易度：${{beginner:'初級',intermediate:'中級',advanced:'上級'}[s.difficulty] || '未設定'}`;
  const href = problemHref(id);
  $('problem-link').hidden = !href;
  $('problem-link').setAttribute('href', href || '#');
  // Only a built problem-only document is linked; no source/solution URLs.
  $('original-note').hidden = s.source_type !== 'original';
  $('detail-metrics').replaceChildren(metric('初回',seconds(s.first?.elapsed_seconds),`${result(s.first)} · ヒント ${hint(s.first)}`),metric('最新',seconds(s.latest?.elapsed_seconds),`${result(s.latest)} · ヒント ${hint(s.latest)}`),metric('参考：全試行の短縮率',percent(s.rawReduction),'正誤・ヒント条件は未統一'),metric('自力正解の短縮率',percent(s.independentReduction),`比較対象 ${s.independentCount}回`),metric('再試行回数',`${s.reviews}回`,'解説・ヒントありも含む'),metric('独立再試行',`${s.independentReviews}回`,`自力正解 ${s.independentReviewSuccesses}回`),metric('現在の目標',target(s.target_seconds),'履歴には各回の目標を保持'));
  $('quality').textContent = !s.latest?.target_seconds ? '目標時間は未設定です。目標達成は判定しません。独立再試行と支援付きの再作成は区別します。' : s.targetMet ? '最新は目標時間内の自力正解です。理解の定着はご自身で確認してください。' : '最新の自力正解・目標時間内の条件は未達成です。速度だけでなく、正誤とヒントの有無を確認しましょう。';
  renderList(); requestDetail(); $('detail-title').focus({preventScroll:true}); $('detail').scrollIntoView({behavior:'smooth',block:'start'});
}
function requestDetail() { worker.postMessage({type:'detail',token:++request,id:selected,page:historyPage}); }
function renderHistory(data) {
  if (data.token !== request || data.id !== selected) return;
  historyPage = data.page; chartRows = data.chart;
  $('history').replaceChildren(table(['回数','実施日','目標','実測','正誤','ヒント','次回復習'],data.history.map(r => [attemptLabel(r),r.solved_on,target(r.target_seconds),seconds(r.elapsed_seconds),result(r),hint(r),r.next_review_on||'未指定'])));
  $('history-page').textContent = `${historyPage+1} / ${Math.max(1,Math.ceil(data.total/50))}`; $('history-prev').disabled = !historyPage; $('history-next').disabled = (historyPage+1)*50 >= data.total; draw();
}
function draw() {
  const canvas = $('time-chart'); if ($('detail').hidden) return;
  const width = canvas.clientWidth, height = canvas.clientHeight, dpr = window.devicePixelRatio || 1;
  canvas.width = width*dpr; canvas.height = height*dpr; const c = canvas.getContext('2d'); c.scale(dpr,dpr);
  if (!chartRows.length) { c.font='16px system-ui'; c.fillStyle='#526675'; c.fillText('まだ試行記録がありません。',16,40); return; }
  const left=60, right=width-20, top=24, bottom=height-38;
  const max = Math.max(1,...chartRows.flatMap(r=>[+r.target_seconds,+r.elapsed_seconds]))*1.1;
  const x = i => chartRows.length===1 ? (left+right)/2 : left+i*(right-left)/(chartRows.length-1), y=v=>bottom-v/max*(bottom-top);
  c.font='14px system-ui'; c.lineWidth=1;
  for(let i=0;i<=4;i++){const value=max*i/4;c.strokeStyle='#dce4eb';c.beginPath();c.moveTo(left,y(value));c.lineTo(right,y(value));c.stroke();c.fillStyle='#526675';c.fillText(String(Math.round(value)),4,y(value)+5);}
  c.strokeStyle='#215bc5';c.setLineDash([6,4]);c.beginPath();let targetStarted=false;chartRows.forEach((r,i)=>{if(!r.target_seconds){targetStarted=false;return;}if(targetStarted)c.lineTo(x(i),y(+r.target_seconds));else c.moveTo(x(i),y(+r.target_seconds));targetStarted=true;});c.stroke();c.setLineDash([]);
  if(chartRows.length===1 && chartRows[0].target_seconds){c.setLineDash([6,4]);c.beginPath();c.moveTo(left,y(+chartRows[0].target_seconds));c.lineTo(right,y(+chartRows[0].target_seconds));c.stroke();c.setLineDash([]);}
  // Break the line at unmeasured attempts instead of pretending they took zero seconds.
  c.strokeStyle='#8595a5';c.beginPath();let started=false;chartRows.forEach((r,i)=>{if(!r.elapsed_seconds){started=false;return;}if(started)c.lineTo(x(i),y(+r.elapsed_seconds));else c.moveTo(x(i),y(+r.elapsed_seconds));started=true;});c.stroke();
  chartRows.forEach((r,i)=>{if(!r.elapsed_seconds)return;const xx=x(i),yy=y(+r.elapsed_seconds);c.strokeStyle=r.correct==='false'?'#be3545':r.correct==='true'?'#087c64':'#526675';c.fillStyle=c.strokeStyle;c.lineWidth=2;c.beginPath();if(r.correct==='false'){c.moveTo(xx-4,yy-4);c.lineTo(xx+4,yy+4);c.moveTo(xx+4,yy-4);c.lineTo(xx-4,yy+4);c.stroke();}else if(r.correct==='unknown'){c.moveTo(xx,yy-5);c.lineTo(xx+5,yy);c.lineTo(xx,yy+5);c.lineTo(xx-5,yy);c.closePath();c.stroke();}else{c.arc(xx,yy,4,0,Math.PI*2);c.fill();}if(r.hint_used!=='false'){c.strokeStyle='#a45b00';c.strokeRect(xx-7,yy-7,14,14);}});
  c.fillStyle='#526675';c.textAlign='left';c.fillText(`第${chartRows[0].round}回`,left,height-10);c.textAlign='right';c.fillText(`第${chartRows.at(-1).round}回`,right,height-10);
}
async function load() {
  if(loading)return;loading=true;$('reload').disabled=true; worker?.terminate();request++;selected='';page=0;conceptPage=0;$('detail').hidden=true;summaries=[];overview=null;
  // Clear stale results before a reload so failures cannot look like current data.
  for(const id of ['metrics','concept-chart','month-chart','month-table','problem-list','results-count','due-summary']) $(id).replaceChildren();
  setStatus('CSVを検証しています…');
  try {
    const texts = await Promise.all(['problems','review_log'].map(async name=>{const response=await fetch(`./data/${name}.csv`,{cache:'no-store'});if(!response.ok)throw Error(`${name}.csv: HTTP ${response.status}`);return response.text();}));
    worker = new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
    worker.onerror=()=>{setStatus('データ処理に失敗しました。通信・ブラウザーの対応状況を確認してください。',true);loading=false;$('reload').disabled=false;};
    worker.onmessage=({data})=>{if(data.type==='error'){setStatus(`データエラー：${data.message}`,true);loading=false;$('reload').disabled=false;return;}if(data.type==='init'){summaries=data.summaries;overview=data.overview;loading=false;renderOverview();renderList();setStatus(`検証済み · ${overview.registered}問 / ${overview.total}試行 · ${todaySeoul()}時点の予定`);$('reload').disabled=false;}else if(data.type==='detail')renderHistory(data);};
    worker.postMessage({type:'init',problems:texts[0],reviews:texts[1]});
  } catch(error){setStatus(`読み込み失敗：${error.message}。再読み込みしてください。`,true);loading=false;$('reload').disabled=false;}
}
let timer; $('search').oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{page=0;renderList();},150);};
$('concept').onchange=$('due').onchange=()=>{page=0;renderList();};
$('prev').onclick=()=>{page--;renderList();};$('next').onclick=()=>{page++;renderList();};
$('concept-prev').onclick=()=>{conceptPage--;renderConcepts();};$('concept-next').onclick=()=>{conceptPage++;renderConcepts();};
$('history-prev').onclick=()=>{historyPage--;requestDetail();};$('history-next').onclick=()=>{historyPage++;requestDetail();};
$('reload').onclick=load; new ResizeObserver(draw).observe($('time-chart')); load();
