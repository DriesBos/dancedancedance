# Agents Notes

- Tech stack: Next.js, App Router, React, TypeScript, pnpm, Storyblok, Sass/CSS Modules, Zustand, GSAP, Mux, and Netlify.
- State management: keep shared UI state in the Zustand store at `src/store/store.tsx`; keep component-only interaction state local.
- Theming/design: themes are explicit `LIGHT`/`DARK`/`NIGHT` tokens wired through `src/lib/theme.ts`, Sass variables/modules, Storyblok blok components, and motion-forward UI transitions.
- Local skills: use the repo skills in `skills/` when working on Next/Storyblok/Sass, Zustand UI state, or theme/design behavior.
- Styling: read `skills/styling/SKILL.md` before writing any Sass. `src/assets/styles/global.sass` is an index of partials in `src/assets/styles/global/`; component-only rules go in the component's `.module.sass`; values come from tokens in `vars.sass`.
- Naming conventions: use PascalCase for React components and component folders, camelCase for functions/state/actions, UPPERCASE for theme constants, and kebab-case for route segments, data attributes, and behavior values.
- Do not add reduced motion preference handling (`prefers-reduced-motion`); this project intentionally keeps motion enabled unless the user explicitly asks otherwise.
- Don't push to main unless specifically asked to do so.

## Sprint Branch And Release Workflow

- Preferred workflow: work locally on the `develop` branch in Dries's checkout and leave changes uncommitted so Dries can review the diff in his IDE. Don't create feature branches or PRs for routine work unless asked.
- After Dries reviews, commit and push to `develop`, then merge `develop` into `main` to release.
- Use a draft PR into `main` only when a deploy preview is needed.
- After preview review and required checks, release only when explicitly requested: merge into `main` with a merge commit and keep `develop`.
- Merge any hotfixes on `main` back into `develop`.
- Keep Netlify's production branch set to `main`. Use one production deployment system; check for duplicate Netlify Git and GitHub Actions deployment triggers before changing deployment settings.
- Batch production releases to conserve Netlify credits; do not publish each intermediate change.

## Deploy Checks

- Netlify site id: `413466f9-c196-4d8d-8058-b83cda25c765`.
- Netlify project: `https://app.netlify.com/projects/dries-bos`.
- Production URL: `https://www.driesbos.com`.
- When debugging deploys, inspect GitHub first:
  - `gh pr checks <pr-number>`
  - `gh api repos/DriesBos/dancedancedance/commits/<sha>/check-runs --jq '{total_count, check_runs: [.check_runs[] | {name, status, conclusion, html_url, app: .app.slug}]}'`
  - `gh api repos/DriesBos/dancedancedance/commits/<sha>/status --jq '{state: .state, statuses: [.statuses[] | {context, state, target_url, description}]}'`
- If GitHub points to a Netlify deploy id, inspect that deploy next with the Netlify connector: `get-deploy-for-site` using the site id above and the deploy id from GitHub/Netlify.
- GitHub Actions deploys require repository secrets `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID`; branch protection expects required checks `check`, `deploy-preview`, and `netlify/dries-bos/deploy-preview`.

## Browser Checks

- Use the `/_next/mcp` checks from `skills/next-dev-loop/SKILL.md` for Next.js runtime verification.
- In Codex Desktop, use the in-app browser for isolated localhost checks by default. Use connected Chrome when the user explicitly requests it or existing Chrome state/extensions matter. Check visible behavior and browser console output, then cross-check `get_compilation_issues`, `get_errors`, and `get_page_metadata` through `/_next/mcp`.
- Do not launch `pnpm exec agent-browser` from the Codex Desktop sandbox. Its Chrome for Testing child cannot register with macOS and causes crash notifications. Do not retry the launch or misdiagnose it as an app failure.
- Use the full `agent-browser` path from `next-dev-loop` only outside the app sandbox or against an externally started Chrome CDP endpoint. Reserve it for React fiber/render-count or vitals checks that managed browser control cannot provide.
- Fall back to source inspection only when both managed browser surfaces are unavailable, and state that live browser proof is missing.

## Entrance animation contract

- Files that own the blok entrance: `src/assets/styles/global/_blok.sass` (`.blok` base opacity), `src/assets/styles/global/_entrance.sass` (`.blok-Animate`/`.blok-AnimateHead`, keyframes, stagger), `src/components/PageTransition.tsx`, and `src/components/HeaderInitAnimation.tsx`. The reveal mechanism inside these files may change (GSAP, CSS keyframes, etc.); the invariants below must not.
- `.blok { opacity: 0 }` in `global/_blok.sass` must never be removed without something else reliably driving it back to `opacity: 1` on load/route change — a blok stuck at `opacity: 0` ships an invisible page.
- `.blok-Animate` must stay on every page blok so the entrance targets it: `BlokIntro`, `BlokFilter`, `BlokContainer`, `BlokExperience`, `BlokProjectListClient`, `BlokFooter`, `BlokError`.
- The header flags `data-header-init-complete` and `data-header-intro-visible` (set on `<body>` by `HeaderInitAnimation.tsx`) are load-bearing for BlokHead CSS; don't rename or drop them without updating both sides.
- Source-regex tests are not enough to catch a stuck reveal — run `pnpm test:render` (`scripts/check-entrance.mjs`) after touching any of the above; it does a real headless-Chrome render check.
- The header is slot 0 of the CSS entrance (`.blok-AnimateHead`, `animation-delay: .2s`), body bloks start at slot 1 (`.blok-Animate`, `--blok-enter-delay: .35s`); `HeaderInitAnimation.tsx` no longer animates, it only sets the two body flags after the header's own `blokEnter` animation finishes.
- On a client-side route change `PageTransition.tsx` sets `data-entrance-done` on `<body>` so page bloks start at 0s instead of waiting out the header's slot-0 delay (the header never replays on navigation); the footer's stagger in `global/_entrance.sass` is keyed off the `.page` that isn't hidden (`:not([style*='display: none'])`), since Next keeps the previous route's `.page` in the DOM as a hidden sibling.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
