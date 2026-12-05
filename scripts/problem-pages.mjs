import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { problemDocuments, titles } from '../docs/problem-links.js';

export function problemSection(id, path, root = process.cwd()) {
  if (!/^[A-Z0-9][A-Z0-9_-]{0,79}$/.test(id) ||
      !/^(01_python|02_algorithm|03_data_structure|04_other_languages)\/[a-zA-Z0-9_/-]+\/problems\.md$/.test(path) || path.includes('..')) {
    throw Error('Unsafe problem document: ' + id);
  }
  const full = resolve(root, path);
  if (!full.startsWith(resolve(root) + sep)) throw Error('Problem document outside repository');
  const text = readFileSync(full, 'utf8');
  const sections = [...text.matchAll(/^## ([A-Z0-9_-]+)\s*$/gm)];
  const matches = sections.filter(m => m[1] === id);
  if (matches.length !== 1) throw Error('Missing or duplicate problem heading: ' + id);
  const start = matches[0].index + matches[0][0].length;
  const rest = text.slice(start);
  const end = rest.search(/^## /m);
  return (end < 0 ? rest : rest.slice(0, end)).trim();
}

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export function problemPage(id, text) {
  // No Markdown HTML execution or external links. Only the selected problem section.
  return `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(titles[id] ?? id)} | 問題文書</title><link rel="stylesheet" href="../style.css"><main><section class="panel"><h1>${escape(titles[id] ?? id)}</h1><small>${escape(id)}</small><p>問題文書（解答なし）</p><div style="white-space:pre-wrap;overflow-wrap:anywhere">${escape(text)}</div><p><a href="../index.html">ダッシュボードに戻る</a></p></section></main></html>`;
}

export function collectProblemPages(model) {
  for (const id of Object.keys(problemDocuments)) if (!model.problems.has(id)) throw Error('Unknown document ID: ' + id);
  return [...model.problems.keys()].map(id => {
    if (!Object.hasOwn(problemDocuments, id)) throw Error('Missing problem document: ' + id);
    return { id, html: problemPage(id, problemSection(id, problemDocuments[id])) };
  });
}
