# Omnivore Design System

**One design language, two surfaces.** The single source of truth for the venture's visual
language — shared **CSS tokens** plus a **React primitive library** — consumed by both the
customer-ops **cloud dashboard** (light) and the industrial **HMI** on the WAGO panel (dark).

> **Look first:** open the live gallery at
> **<https://leonardclassen.github.io/omnivore-design/>** and flip the
> **Light · Cloud / Dark · Industrial** switch. Three pages — **Tokens** (the design truth, read
> live from `tokens.css`), **Components** (the real `ui/` React primitives) and **Beispiele**
> (clickable HMI and cloud screens built only from them) — all re-theme from the same tokens;
> nothing is hard-coded. Run it locally with `npm install && npm run dev`.

---

## What's in here

| Path | Role |
|---|---|
| [`tokens.css`](tokens.css) | **The token API.** Framework-neutral CSS custom properties: colors (2 theme maps), type, spacing, radii, shadows, motion. Consumable by *any* surface, even build-less via `<link>`. |
| [`components.css`](components.css) | Component stylesheet — token-driven, theme-aware. The same class renders surface-appropriately per `[data-theme]`. |
| [`diagram.css`](diagram.css) | **Overview diagrams** (company map, factory map, roadmap): bands, groups, status-dot boxes, tap-only labelled lines, numbered workflows, details panel. Tokens only. See [Diagrams](#diagrams). |
| [`ui/`](ui/) | **The React primitive library** — thin `.tsx` wrappers over the `components.css` classes: HMI/layout (`Card` · `Stat` · `Led` · `Empty`), controls (`Btn` · `Modal` · `Select` · `Field` · `Input`), status (`Badge` · `Banner` · `Progress`), structure/data (`Table` · `Tabs` · `Stepper` · `KV` · `Avatar` · `Skeleton` · `RadioCard`). `Card`/`Stat`/`Btn`/`Led`/`Empty` are extracted 1:1 from the HMI. |
| [`fonts/`](fonts/) | **Self-hosted fonts** (the HMI panel is offline): Inter, Montserrat, JetBrains Mono as variable woff2 + OFL licences; `fonts/fonts.css` declares them. Regenerate with `npm run fonts`. |
| [`assets/logo/`](assets/logo/) | The logo: official flat **V6a** mark (EPS/PNG + brand sheet) and the Glitzer-Fliege; which file for which ground is in its README. |
| [`gallery/`](gallery/) | The Vite site published to GitHub Pages — **Tokens**, **Components**, **Beispiele** and **Diagrams** pages, both themes. The living reference; show it to teammates. |
| [`scripts/a11y.mjs`](scripts/a11y.mjs) | **Quality gate** (`npm run a11y`): axe-core WCAG 2.2 A/AA over every gallery screen in both themes, plus keyboard/ARIA contract checks, reduced motion, forced colors and offline fonts. Must end with 0 / 0. |
| [`scripts/page-check.mjs`](scripts/page-check.mjs) | **Probe for any Omnivore web result** (artifact, cockpit page, HMI view): `npm run page-check -- <file.html or URL> --expect "<selector>=<count>"`. Three views (1200 light, 412 dark, 360 light): no sideways overflow, counts equal the source, in-page anchors resolve, no text under 13 px outside badges/eyebrows/table heads, no script error, axe-core WCAG 2.2 A/AA. Exit 1 on a finding. Self-test: `npm run page-check:test` (planted defects in `scripts/page-check-fixtures/` must all trip). Rule: global CLAUDE.md "Web results are checked with Playwright". |

**Scope: shared tokens + a React primitive library.** `tokens.css` is framework-neutral and
consumable by any surface. The `ui/` components are consumed by build-based surfaces — the
**HMI is the first consumer**; the cloud app consumes `tokens.css` now and the components once
it is a real React/Vite build. Where the two surfaces genuinely diverge (button emphasis, card
titles, touch targets), the component adapts per theme via `[data-theme]` rules in
`components.css` — one component, surface-appropriate treatment.

## How to consume — git submodule

Neither app owns the design; both pin this repo as a submodule.

```bash
git submodule add <this-repo-url> vendor/omnivore-design
git submodule update --init --recursive   # after clone; the classic gotcha
```

**Tokens only** (any surface, incl. build-less):

```html
<link rel="stylesheet" href="vendor/omnivore-design/fonts/fonts.css" />
<link rel="stylesheet" href="vendor/omnivore-design/tokens.css" />
<link rel="stylesheet" href="vendor/omnivore-design/components.css" />
<link rel="stylesheet" href="vendor/omnivore-design/diagram.css" />   <!-- overview diagrams only -->
<html data-theme="light-cloud">      <!-- default; may be omitted -->
<html data-theme="dark-industrial">  <!-- the HMI -->
```

**React components** (build-based surfaces — HMI, future cloud). Add a bundler alias to
`vendor/omnivore-design/ui/src`, load the two stylesheets once, then:

```tsx
import { Btn, Card, Stat, Led, Empty } from "@omnivore/design/ui";
// e.g. in the HMI, ui.tsx becomes a thin re-export shim so no screen import changes.
```

`react` is a peer dependency (the consumer provides it). The lib is dependency-free otherwise.

## Diagrams

**`diagram.css` owns how overview diagrams look** — the company map, factory maps, the roadmap.
How diagrams are *made* (one LikeC4 model, the picture built by CI, the C4 review checklist) is
owned by omnivore-meta: README, *Decisions*, 2026-11-29 "diagrams as code, one model, our own
layout". This section does not repeat it.

Reference look: the **Omnivore Company Map** (omnivore-meta `reports/company-map/`).

![Omnivore Company Map, light, nothing selected](assets/diagrams/company-map-reference.png)

### Look rules

1. **Fixed bands, top to bottom.** Each band is one layer (people → channels → agents → platform →
   code → machines, or the page's own order) with a short name and a one-line note in a left
   column. The order never depends on the data; same model, same picture.
2. **Groups** cluster boxes inside a band under a small uppercase heading. A band without groups
   uses one frameless group (`is-solo`).
3. **Small boxes**: a status dot, the name, **one** summary line. Everything else goes in the
   details panel. Status is a fixed set, shown by the dot and the legend: `live` (filled `--ok`),
   `building` (filled `--info`), `planned` (ring `--warn`), `external` (grey ring), `retired`
   (faded, name struck through).
4. **Lines only on tap.** Nothing is drawn until a box or a workflow is picked. Then the lines
   appear, **each labelled** with its relation (C4: every relation labelled), and everything
   unrelated fades. Dashed = a relation of the picked box; solid = a workflow step.
5. **Workflows** are pill buttons above the map. Picking one numbers its boxes in order (a box
   visited twice shows `1·5`) and lists the steps in the panel.
6. **Details panel** on the right (below the map under 980 px): kind, name, status pill, facts,
   text, "Connected to" and "Part of" as tappable chips. **× closes it, and so does Esc**, back to
   the "how to read this" start panel.
7. **Two themes, phone width.** `light-cloud` and `dark-industrial` come from `tokens.css`. At
   ≤ 640 px the band name stacks above its groups; the page has a 16 px gutter and no sideways
   scroll. On a phone, stacked lines can overlap their labels; the panel always lists the same
   relations as text, so nothing is only in the picture.
8. **Tokens only.** No colour literal in `diagram.css` (`npm run check:tokens` fails on one); brand
   green (`--brand`) for interaction and lines, `--ok` only for the "live" dot (two-green rule).

### Classes (prefix `omv-dg-`)

| Class | What it is |
|---|---|
| `omv-dg-page` | page frame: max width, 16 px safe-area gutter |
| `omv-dg-header` · `omv-dg-title` · `omv-dg-sub` | title row; `omv-dg-legend` holds the status items |
| `omv-dg-dot` + `[data-status]` | status dot; `data-status` on the dot or its parent: `live` `building` `planned` `external` `retired` |
| `omv-dg-flows` · `omv-dg-flows-label` · `omv-dg-flow` · `omv-dg-clear` | workflow bar; a flow button carries `aria-pressed` |
| `omv-dg-layout` | grid: map \| 340 px panel; one column under 980 px |
| `omv-dg` (+ `is-focus`) | the map, `position: relative`; `is-focus` while something is picked |
| `omv-dg-band` · `omv-dg-band-head` · `omv-dg-groups` | one band: head (`h2` + `p`) and its groups |
| `omv-dg-group` (+ `is-solo`) · `omv-dg-nodes` | a group (`h3` heading) and its boxes |
| `omv-dg-node` (+ `is-selected`, `is-related`, `[data-status]`) | a box: a `<button>` with dot, name and `<small>` summary |
| `omv-dg-step` | the step number badge inside a box |
| `omv-dg-wires` · `path.is-soft` · `text.omv-dg-wire-label` | the SVG over the map (`aria-hidden`), its lines and labels |
| `omv-dg-panel` · `omv-dg-panel-head` · `omv-dg-panel-close` · `omv-dg-kind` | details panel, its head row and the × button |
| `omv-dg-pill` · `omv-dg-facts` · `omv-dg-links` · `omv-dg-link` · `omv-dg-steps` · `omv-dg-mono` | panel contents |
| `omv-dg-foot` | source line: what the page is generated from, and when |

The page script sets the state classes, draws the lines and handles Esc; the CSS styles them.
Two working drivers: the gallery's **Diagrams** page ([`gallery/Diagrams.tsx`](gallery/Diagrams.tsx),
React) and the Company Map itself (vanilla JS, about 80 lines). `npm run a11y` checks both themes
of the gallery page and the contract: no lines before a tap, every line labelled, × and Esc clear.

## Interactive primitives — hand-rolled, zero-dependency

`Modal` and `Select` are hand-rolled, **not** pulled from a headless UI kit (Radix et al.). The
HMI is a **keyboard-less touch kiosk**: the `omv-modal-scrim` already blocks background touches, so
a heavy focus-trap buys nothing here — the honest wins (consistent Escape / scrim-close, an
accessible native select) are only a few lines each. `Modal` renders inline (a `position: fixed`
scrim, no `react-dom` portal) and `Select` is a styled **native** `<select>` (the OS picker is the
best touch affordance). So the lib's only peer dependency stays `react`. If a heavier a11y need
ever appears (e.g. a permanent maintenance keyboard), swapping in a headless kit is a lib-local
change no consumer import sees.

## The two-green rule (read before touching greens)

Green is the one company accent, but a green button must never read as an "OK" status on the
dark panel. So there are **two green tokens, split by role**:

- `--brand` — **interactive only**: primary CTAs, focus rings, selected/active, links, brand marks.
- `--ok` — **operational status only**: "running / healthy / present" LEDs and status pills.

Different hues (yellow-green brand vs cool status-emerald): `--brand #57a639` (the logo's grass
green, RAL 6018) vs `--ok #10b981` / dark `#34d399`. Don't use `--brand` for status or `--ok`
for interaction.

## Salience budget on the HMI (dark-industrial)

Owned by the plant repo's **ADR-013** (`AutomatisierteMastanlageV2.1/10_design/decisions/`) and
`HMI-INV-130`; the design system enforces it, it does not redefine it. The HMI keeps its coloured
dark language but reserves **saturated colour for the abnormal** (ISA-101 / High Performance HMI):

- a normal **measured value is neutral text** — `<Stat tone="ok">` leaves the value uncoloured on
  this theme; only `warn` / `err` colour a value;
- `--ok` green confirms sparingly: a muted LED dot, never a fill, never a value;
- alarms come in **two classes**, fault (`--err`) and warning (`--warn`) — deliberately **no
  priority ranks** (plant spec `diagnostics_chain`, DIAG-UI-225), so there are no priority tokens.

`npm run a11y` measures the rule on the rendered HMI example (computed colour, not class names).

## Colour as text — the `-text` tokens

The base role colours (`--brand`, `--ok`, `--warn`, `--err`, `--info`) are for **fills, dots and
borders**. Where a role colour is used **as text** (badge, banner, field error, active tab, stat
value), use its `-text` token: those hold **4.5:1** on their soft fill, on white and on the
canvas (WCAG 1.4.3). A solid danger fill takes `--err-fill` + `--err-contrast`; a solid brand
fill takes `--brand-contrast` (dark ink — white on the brand green is only 3.0:1). Input,
select and option-card edges use `--border-control` (≥ 3:1, WCAG 1.4.11).

## Brand

Source: the official **Omnivore V6a** logo (`assets/logo/flach/`, brand sheet
`Omnivore_Informationen_V6a.pdf`). Brand green = **RAL 6018 `#57A639`** (the later grass-green
version of the mark), grey `#3C3C3B`, typeface **Montserrat** → `--font-display` for headings;
body text stays Inter.

## Themes

| Theme | Surface | Basis |
|---|---|---|
| `light-cloud` (default) | customer-ops cloud dashboard | logo-green brand on a slate light canvas; solid primary buttons |
| `dark-industrial` | HMI on the WAGO Web Panel 400 | GitHub-dark "Industrial Glass"; calm soft-accent primary, touch targets, mono-uppercase card titles; blue `--info` (the old teal is retired) |

Token **names** are theme-invariant; only their **values** (and a few ergonomic treatments)
change per theme. Add a role once in `tokens.css` and both surfaces inherit it.

## Provenance

A blend: the token architecture, type/spacing/radii/shadow ramps, and the customer-ops
component vocabulary come from the Omnivore customer-ops design bundle; the `dark-industrial`
theme values and the primitives (`Card`/`Stat`/`Btn`/`Led`/`Empty`, LED status, touch targets,
tabular-mono numerics) come from the `AutomatisierteMastanlage` HMI's "Industrial Glass"
language (ADR-013).

## Versioning

Current version: see [`package.json`](package.json); every change is listed in
[`CHANGELOG.md`](CHANGELOG.md). `tokens.css` + `components.css` + `diagram.css` + `fonts/fonts.css` + the `ui/`
public exports are the API; treat changes to token *names* or component *props* as breaking.
Each release is tagged `vX.Y.Z` — pin the submodule to a tag, not to `main`.
