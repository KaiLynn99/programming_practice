// Navigation metadata only: no timing, results, answers or source URLs.
export const problemDocuments = Object.freeze({
  'PY-LOOP-001': '01_python/07_loop/problems.md',
  'PY-LIST-001': '01_python/08_list/problems.md'
});
export function problemHref(id) {
  return Object.hasOwn(problemDocuments, id) ? `./problems/${encodeURIComponent(id)}.html` : null;
}
export const titles = Object.freeze({
  'PY-LOOP-001': '正三角形の出力',
  'PY-LIST-001': '奇数・偶数の分類と合計'
});
