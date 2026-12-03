// Navigation metadata only: no timing, results, answers or source URLs.
export const problemDocuments = Object.freeze({
  'PY-LOOP-001': '01_python/07_loop/problems.md'
});
export function problemHref(id) {
  return Object.hasOwn(problemDocuments, id) ? `./problems/${encodeURIComponent(id)}.html` : null;
}
