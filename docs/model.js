import { titles } from './problem-links.js';
export const PROBLEM_FIELDS = 'problem_id,version,learning_source,platform,source_type,official_url,concepts,difficulty,target_seconds,registration_basis,publication_status,rights_checked_on,rights_note'.split(',');
export const REVIEW_FIELDS = 'record_id,supersedes_id,problem_id,round,solved_on,target_seconds,elapsed_seconds,correct,hint_used,next_review_on'.split(',');

// RFC 4180 quoting, UTF-8 BOM, CRLF and embedded newlines; fail closed.
export function parseCSV(text, fields) {
  text = text.replace(/^\uFEFF/, '');
  const rows = []; let row = [], value = '', quoted = false, closed = false;
  const cell = () => { row.push(value); value = ''; closed = false; };
  const line = () => { cell(); if (row.some(v => v !== '')) rows.push(row); row = []; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { value += '"'; i++; } else { quoted = false; closed = true; } }
      else value += ch;
    } else if (ch === '"') {
      if (value || closed) throw Error('CSV: 不正な引用符');
      quoted = true;
    } else if (ch === ',') cell();
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; line(); }
    else { if (closed) throw Error('CSV: 引用符の後に不正な文字'); value += ch; }
  }
  if (quoted) throw Error('CSV: 引用符が閉じていません');
  if (value || row.length || closed) line();
  if (!rows.length || rows[0].join(',') !== fields.join(',')) throw Error('CSV: ヘッダーが仕様と一致しません');
  return rows.slice(1).map((r, i) => {
    if (r.length !== fields.length) throw Error(`CSV: ${i + 2}行目の列数が不正です`);
    return Object.fromEntries(fields.map((f, j) => [f, r[j]]));
  });
}
const assert = (ok, message) => { if (!ok) throw Error(message); };
const id = v => /^[A-Z0-9][A-Z0-9_-]{0,79}$/.test(v);
// 個人実習の既存記録は RUN- と標準UUID(v4)の組み合わせ。問題IDの規則は維持する。
const recordId = v => id(v) || /^RUN-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
const integer = (v, min) => /^\d+$/.test(v) && Number.isSafeInteger(+v) && +v >= min;
export const validDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const urlOK = v => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; } };

export function buildModel(problemText, reviewText) {
  const catalog = parseCSV(problemText, PROBLEM_FIELDS), events = parseCSV(reviewText, REVIEW_FIELDS);
  const problems = new Map(), eventMap = new Map(), replaced = new Set();
  for (const p of catalog) {
    const tag = `問題 ${p.problem_id}`;
    assert(id(p.problem_id), `${tag}: ID不正`);
    const previous = problems.get(p.problem_id);
    assert(integer(p.version, 1) && +p.version === (previous ? +previous.version + 1 : 1), `${tag}: versionは1から順に追記`);
    for (const f of ['learning_source', 'platform', 'concepts', 'rights_note']) assert(p[f].trim(), `${tag}: ${f}が空欄`);
    assert(p.concepts.split('|').every(v => v.trim() && v === v.trim()) && new Set(p.concepts.split('|')).size === p.concepts.split('|').length, `${tag}: 概念の空欄・重複`);
    assert(['', 'beginner', 'intermediate', 'advanced'].includes(p.difficulty), `${tag}: 難易度不正`);
    assert(['user_wrong', 'user_weak'].includes(p.registration_basis), `${tag}: 明示指定が必要`);
    assert(p.target_seconds === '' || integer(p.target_seconds, 1), `${tag}: 目標時間は正の整数秒`);
    assert(validDate(p.rights_checked_on), `${tag}: 公開条件の確認日不正`);
    assert(!p.official_url || urlOK(p.official_url), `${tag}: 公式URLはhttpsのみ`);
    const statuses = { original: 'original', official_public: 'allowed', restricted_concept: 'metadata_only' };
    assert(statuses[p.source_type] === p.publication_status && statuses[p.source_type], `${tag}: 出典区分と公開範囲が不一致`);
    assert(p.source_type !== 'official_public' || p.official_url, `${tag}: 公開可能な公式URLが必要`);
    problems.set(p.problem_id, p);
  }
  for (const r of events) {
    const tag = `記録 ${r.record_id}`;
    assert(recordId(r.record_id) && !eventMap.has(r.record_id), `${tag}: ID不正・重複`);
    assert(problems.has(r.problem_id), `${tag}: 未登録の問題ID`);
    assert(integer(r.round, 0), `${tag}: 回数は0以上の整数`);
    assert(r.target_seconds === '' || integer(r.target_seconds, 1), `${tag}: 目標時間不正`);
    assert(r.elapsed_seconds === '' || integer(r.elapsed_seconds, 1), `${tag}: 実測時間は正の整数秒または空欄`);
    assert(validDate(r.solved_on), `${tag}: 実施日不正`);
    assert(!r.next_review_on || (validDate(r.next_review_on) && r.next_review_on >= r.solved_on), `${tag}: 次回復習日不正`);
    assert(['true', 'false', 'unknown'].includes(r.correct) && ['true', 'false', 'unknown'].includes(r.hint_used), `${tag}: 正誤・ヒント値不正`);
    if (r.supersedes_id) {
      const old = eventMap.get(r.supersedes_id);
      assert(old && !replaced.has(old.record_id) && old.problem_id === r.problem_id && old.round === r.round, `${tag}: 訂正元不正（同じ問題・回数の最新記録を指定）`);
      replaced.add(old.record_id);
    }
    eventMap.set(r.record_id, r);
  }
  const histories = new Map([...problems.keys()].map(k => [k, []]));
  for (const r of events) if (!replaced.has(r.record_id)) histories.get(r.problem_id).push(r);
  const concepts = new Map(), months = new Map(); let total = 0, reviewCount = 0, seconds = 0, unmeasured = 0;
  const summaries = [];
  for (const p of problems.values()) {
    const h = histories.get(p.problem_id).sort((a, b) => +a.round - +b.round);
    h.forEach((r, i) => {
      assert(+r.round === i, `${p.problem_id}: 回数は初回0から欠番・重複なく追記`);
      assert(i === 0 || r.solved_on >= h[i - 1].solved_on, `${p.problem_id}: 実施日の順序不正`);
      total++; if (+r.round > 0) reviewCount++;
      if (r.elapsed_seconds) seconds += +r.elapsed_seconds; else unmeasured++;
      const month = r.solved_on.slice(0, 7);
      const m = months.get(month) ?? { month, attempts: 0, reviews: 0 };
      m.attempts++; if (+r.round > 0) m.reviews++; months.set(month, m);
      for (const concept of p.concepts.split('|')) {
        const c = concepts.get(concept) ?? { concept, attempts: 0, known: 0, correct: 0, independent: 0 };
        c.attempts++; if (r.correct !== 'unknown') c.known++;
        if (r.correct === 'true') { c.correct++; if (r.hint_used === 'false') c.independent++; }
        concepts.set(concept, c);
      }
    });
    summaries.push(summarize(p, h));
  }
  return { problems, histories, summaries, overview: { total, reviewCount, seconds, unmeasured, registered: problems.size, practiced: summaries.filter(s => s.attempts).length, concepts: [...concepts.values()].sort((a,b) => a.concept.localeCompare(b.concept, 'ja')), months: [...months.values()].sort((a,b) => a.month.localeCompare(b.month)) } };
}
export function summarize(p, h) {
  const first = h[0], latest = h.at(-1);
  const independent = h.filter(r => r.correct === 'true' && r.hint_used === 'false' && r.elapsed_seconds);
  const reduction = (a,b) => a && b && a !== b && a.elapsed_seconds && b.elapsed_seconds ? (1 - +b.elapsed_seconds / +a.elapsed_seconds) * 100 : null;
  return { ...p, title: titles[p.problem_id] ?? p.problem_id, attempts: h.length, reviews: Math.max(0, h.length - 1), first, latest,
    rawReduction: reduction(first, latest), independentReduction: reduction(independent[0], independent.at(-1)),
    independentCount: independent.length,
    independentReviews: h.filter(r => +r.round > 0 && r.hint_used === 'false').length,
    independentReviewSuccesses: h.filter(r => +r.round > 0 && r.hint_used === 'false' && r.correct === 'true').length,
    targetMet: !!latest && !!latest.target_seconds && latest.correct === 'true' && latest.hint_used === 'false' && !!latest.elapsed_seconds && +latest.elapsed_seconds <= +latest.target_seconds,
    next: latest?.next_review_on ?? '' };
}
export function filterProblems(summaries, { query = '', concept = '', due = false, today = '' } = {}) {
  const q = query.trim().toLocaleLowerCase();
  return summaries.filter(p => (!q || `${p.problem_id} ${p.title} ${p.concepts} ${p.learning_source} ${p.platform}`.toLocaleLowerCase().includes(q)) && (!concept || p.concepts.split('|').includes(concept)) && (!due || (p.next && p.next <= today)));
}
export function todaySeoul() { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
