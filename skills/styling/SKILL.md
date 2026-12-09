---
name: styling
description: Use before adding or changing any Sass in this repo (global partials, .module.sass files, tokens in vars.sass, body-state or theme overrides).
---

# Styling

Plain Sass (indented `.sass`) with CSS modules. No Tailwind, no CSS-in-JS.

## Where a rule goes

Ask in this order and stop at the first yes:

1. **Is it a value (color, spacing, size, duration)?** → token in `src/assets/styles/vars.sass`. Theme colors are `--theme-*` and get a value per theme (`:root` = LIGHT, `body[data-theme='DARK']`, `body[data-theme='NIGHT']`). Never define a `--theme-*` token anywhere else.
2. **Does only one component render the element?** → that component's `.module.sass`.
3. **Is it the shared blok/row/column system, or a class that JS queries or another component's rules target** (`.blok-*`, `.column-*`, `.row`, `.side_Top`, `.imageItem`)? → the matching partial in `src/assets/styles/global/`.
4. **Is it an element default or a one-purpose helper?** → `global/_base.sass` or `global/_utilities.sass`.

`global.sass` is only an index of `@use` lines, in cascade order. Never put rules in it.

| Partial | Owns |
| --- | --- |
| `_base` | `html`, `body`, focus, `main`, `.page`, `mux-player` |
| `_blok` | `.blok`, `.row`, `.column-*`, shared blok variants |
| `_state` | cross-component `body[data-fullscreen|data-page|data-theme]` overrides |
| `_media` | `.imageItem` |
| `_entrance` | `.blok-Animate` entrance contract (see `agents.md`) |
| `_keyframes` | link underline keyframes |
| `_utilities` | `.visuallyHidden`, `.mobile`/`.desktop`, `.headerMobile`/`.headerDesktop`, `.u-muted`, `.cbc` |

## Patterns

- **Tokens only.** Use `var(--…)` from `vars.sass` for colors, spacing and transitions. Don't hardcode colors. Don't invent a token without adding it to `vars.sass`. For muted text, use `color: var(--theme-type-muted)` with `opacity: 1`.
- **Component state in the module.** If a component needs its own fullscreen, page or theme override, keep it in its module:
  ```sass
  :global(body[data-fullscreen='true']) .thing
    padding-top: 0
  ```
  Use `global/_state.sass` only when the selector spans several components.
- **Keep JS hook classes.** Global classes such as `blok`, `blok-Intro`, `blok-Filter`, `blok-ProjectList`, `blok-Project`, `blok-Exp`, `column-*`, `imageItem` and `cbc` are queried by `StackTimelineBehavior`, `ColorBurstTypography`, `PageTransition` and tests. Add a module class next to them; don't replace them.
- **Don't depend on stylesheet order.** Global CSS and module CSS load in separate chunks. When a module overrides a property the global `.blok` base sets (display, flex-direction, padding, opacity), compound the selector so it wins on specificity:
  ```sass
  .blokExp:global(.blok)
    flex-direction: row
  ```
  When moving a global rule into a module, keep at least the old selector's specificity (e.g. `.card > .cardLink` for an old `.blok-Project > .projectCardLink`).
- **Breakpoints** are `770px` (mobile/desktop), `450px` and `400px` (header). Use `(hover: hover)` for hover effects and `(orientation: portrait) and (pointer: coarse)` for the touch stack.
- Don't add `prefers-reduced-motion` handling (see `agents.md`).

## Verify

- `pnpm test:source` runs `src/assets/styles/style-system.source.test.mjs`. It fails on undefined tokens, raw colors, `--theme-*` defined outside `vars.sass`, and rules in `global.sass`.
- If you touch `_entrance.sass`, `.blok` opacity, or `PageTransition`/`HeaderInitAnimation`, run `pnpm test:render`.
- Run `pnpm check` before opening a PR.
