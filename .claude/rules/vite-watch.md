---
paths:
  - "vite*.config.*"
  - "tests/vite-worktree-watch.test.js"
---

# Vite startup and hot reload

The local pnpm store can add hundreds of thousands of watcher entries. Generated
HTML reports can reload a running game. Keep the exclusions in `createViteConfig`
anchored to the checkout root so similarly named source or public paths stay live.

When changing the exclusions, run `node --test tests/vite-worktree-watch.test.js`.
Verify that editing a source module still triggers HMR and writing a report under
`.artifacts` does not reload the page. Compare CPU time and RSS over the same startup
window on the same checkout. Vite can announce readiness while scanning continues.
