# Repository working rules

Scope: KaiLynn99/programming_practice only. Read README.md, REQUIREMENTS.md and data/README.md first.

- Follow the latest explicit user requirements. Register only wrong answers or weak concepts explicitly designated by the user. A wrong response, an old example or an assistant suggestion is not registration authorization.
- Never generate or advance to the next problem until requested. Never set reminders or choose review dates automatically.
- Do not import historical chat problems, scores, images or notes without a separate explicit request. Never invent dates, timing, results or achievements.
- Write public portfolio documents in Japanese. Briefly explain causes, variable/state transitions and reasoning. Distinguish independent success from success after explanation.
- Keep problems.md separate from solutions.md. No answers, hints, mistake analysis or answer-bearing source links in problem files. Put revealing public links in solutions.md or sources.md, never in the dashboard.
- Verify publication rights. Public availability does not imply redistribution permission. Never track restricted original text, identifying metadata or prohibited answers. Independently authored problems must state they are not reproductions.
- The two CSV files are the only structured learning data source. Never duplicate dates, timing, results, rounds or schedules in Markdown.
- Preserve existing CSV rows and order. Append corrections with a new problem version or a new record_id and supersedes_id for the same problem/round. Never silently delete, overwrite, reorder or renumber.
- Time is positive integer seconds; unmeasured is blank. Unknown correctness/hint use is unknown. Initial attempt is round 0.
- Synthetic data stays in tests/. No examples in production CSV, per-problem graph images or committed build output.
- Never publish raw conversations or private career/financial details. Store only agreed technical and learning-management requirements.
- Run npm test and npm run build. In a Git checkout run npm run check:append -- BASE_SHA. Check relevant UI behavior, empty/error states, metrics and links.
- Update existing PR #1. Never merge before user review or deploy a PR branch. Do not modify other repositories.
- Report sources read, inaccessible material, verification results and limitations honestly.
