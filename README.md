# michaelsparre.com

`npm run dev` uses React Fast Refresh. `npm run build` renders the same components to HTML without browser JavaScript. Keep the page usable with ordinary links. Run `npm run preview` to inspect the result.

## Checking a change

In the Linux ARM64 Playwright image pinned in `.github/workflows/deploy.yml`, run `npm ci && npm run lint && npm run build && npm run test:site`. The build includes type checking. When a design change is intentional, run `npm run test:site -- --update-snapshots=changed` in that same image outside CI, review both section screenshots, then commit them with the change.

Pages rebuilds each January 1 for the footer year. If GitHub pauses scheduled jobs during inactivity, re-enable them and run **Check and publish Pages** on main. The weekly external link report is independent of publishing.
