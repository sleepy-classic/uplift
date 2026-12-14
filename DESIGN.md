# Uplift — Design System

Version 1.12.0. Dark first. Light theme is a quiet twin, not a second brand.
The account, wall and owner console keep the same glass, one gold accent and one
clear action per state. Account is Operate: scanability first. Wall is Experience:
let the kept pages lead. Owner is a private workshop: one room per job, huge
numbers first, controls second.

## The idea

Uplift is a calm, expensive tool for people who are not designers.
The page should feel like a dark studio at night: one warm light, a lot of air,
big type, and surfaces that look like glass. Nothing shouts.
No emoji. No stock-photo look. No rainbow gradients.

Design principles, in order:

1. **One promise per screen.** The headline carries the page.
2. **Calm over clever.** Motion is short and soft. Nothing loops.
3. **Touch first.** Every control is at least 44 px tall. The page is designed at 390 px.
4. **Glass is a layer, not a texture.** Blur only where something floats.
5. **Restraint.** One accent colour. No decoration that does not help.

## Colour tokens

All colours are CSS custom properties on `:root`. Dark is the default.
Light values are set in `@media (prefers-color-scheme: light)` and by the
`data-theme="light"` attribute on `<html>` (manual switch, stored in `localStorage`).

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#08090b` | `#f4f2ee` | Page base |
| `--bg-soft` | `#0d0f12` | `#eae7e1` | Section base |
| `--text` | `#f2f0ea` | `#111315` | Primary text |
| `--text-2` | `#b6bcc2` | `#4a5058` | Secondary text |
| `--text-3` | `#868e96` | `#6b7178` | Meta, captions |
| `--line` | `rgba(255,255,255,.10)` | `rgba(17,19,21,.12)` | Hairlines |
| `--line-strong` | `rgba(255,255,255,.18)` | `rgba(17,19,21,.20)` | Field edges |
| `--glass` | `rgba(255,255,255,.055)` | `rgba(255,255,255,.62)` | Glass surface |
| `--glass-hi` | `rgba(255,255,255,.10)` | `rgba(255,255,255,.80)` | Raised glass |
| `--accent` | `#e6d6b8` | `#8a6a35` | Champagne accent, focus, key numbers |
| `--accent-ink` | `#1a1712` | `#fdfaf4` | Text on accent |
| `--high` | `#e78e78` | `#a83c28` | High severity |
| `--medium` | `#dcb26e` | `#8a5e14` | Medium severity |
| `--low` | `#8fb9a8` | `#2f6b57` | Low severity |
| `--ok` | `#9ecfae` | `#2f6b45` | Success |
| `--scrim` | `rgba(4,5,7,.62)` | `rgba(244,242,238,.72)` | Behind floating UI |

Accent is used for at most one element per screen. Severity colours appear only
on the result screen, as a 6 px dot and a small label, never as a filled block.

## Type

Six faces, all self-hosted from `docs/assets/fonts` as latin woff2 with
`font-display: swap`. No Google Fonts and no CDN at run time. Only the face a
page uses is downloaded. Each file is 21–62 KB.

| Token | Default stack | File | Licence |
| --- | --- | --- | --- |
| `--font-display` | `"Fraunces"` | `fraunces-latin.woff2` (variable, optical size 9–144, weight 300–800) | OFL 1.1 |
| `--font-sans` | `"Manrope"`, then system UI | `manrope-latin.woff2` (variable 400–800) | OFL 1.1 |
| `--font-serif` | `"Fraunces"`, then system serif | `fraunces-latin.woff2` | OFL 1.1 |
| `--font-pixel` | `"Silkscreen"` | `silkscreen-400/700.woff2` | OFL 1.1 |
| `--font-mono` | system mono stack | none | — |

Font choices, set with `data-font` on `<html>` and stored in
`localStorage` under `uplift:font` (the control is one row in the home footer):

| `data-font` | Display face | Text face | File | Licence |
| --- | --- | --- | --- | --- |
| *(none — default)* | Fraunces (serif, optical size 9–144) | Manrope | `fraunces-latin.woff2`, `manrope-latin.woff2` | OFL 1.1 |
| `bricolage` | Bricolage Grotesque | system UI | `bricolage-latin.woff2` | OFL 1.1 |
| `fraunces` | Fraunces (same as the default) | Manrope | `fraunces-latin.woff2`, `manrope-latin.woff2` | OFL 1.1 |
| `instrument` | Instrument Serif (400 only) | Manrope | `instrument-serif-latin.woff2`, `manrope-latin.woff2` | OFL 1.1 |
| `space` | Space Grotesk | Space Grotesk | `space-grotesk-latin.woff2` | OFL 1.1 |
| `unbounded` | Unbounded | Manrope | `unbounded-latin.woff2`, `manrope-latin.woff2` | OFL 1.1 |

All families are free under the SIL Open Font License 1.1: they may be used,
changed and shipped with a page, but not sold on their own.
Files come from the Google Fonts release, latin subset, downloaded once and kept
in the repo. Fraunces keeps its optical-size and weight axes; Unbounded keeps
200–900; Space Grotesk keeps 300–700; Manrope keeps 400–800. Fraunces is
subset to Latin, digits and punctuation to stay near 60 KB.
Unbounded is a wide face, so its hero size is smaller (one rule in `uplift.css`).
Instrument Serif has one weight, so the heading weight is set to 400 for it.
The chooser sets `data-font` before first paint from an inline script, so a
stored choice never flashes the wrong face. It preloads only the default pair;
other faces download when a page or the chooser uses them.

Scale. Fluid, clamped, mobile first:

| Token | Size | Line height | Tracking | Use |
| --- | --- | --- | --- | --- |
| `--t-display` | `clamp(2.9rem, 13.2vw, 5.4rem)` | 0.98 | -0.028em | Hero h1 |
| `--t-h2` | `clamp(1.65rem, 6.4vw, 2.35rem)` | 1.10 | -0.018em | Section titles |
| `--t-h3` | `1.0625rem` | 1.35 | -0.005em | Card titles |
| `--t-body` | `1rem` | 1.6 | 0 | Paragraphs |
| `--t-small` | `0.875rem` | 1.5 | 0.005em | Notes, labels |
| `--t-micro` | `0.75rem` | 1.4 | 0.10em (uppercase) | Eyebrow, meta |
| `--t-score` | `clamp(5rem, 30vw, 8.5rem)` | 0.86 | -0.05em | Audit score |

Rules: tighten large text, leave body near zero. Never set one tracking value
for all sizes. Headline max width is 16 characters per line at 390 px.
Body text is never below 14 px, and never wider than 62 characters.

## Spacing

A 4 px base scale: `--s-1: 4px`, `--s-2: 8px`, `--s-3: 12px`, `--s-4: 16px`,
`--s-5: 20px`, `--s-6: 24px`, `--s-7: 32px`, `--s-8: 40px`, `--s-9: 56px`,
`--s-10: 72px`, `--s-11: 96px`.

Page gutter: 20 px at 390 px wide, 24 px above 480 px, 32 px above 900 px.
Section rhythm: 72 px between sections on mobile, 112 px on desktop.
Content column: `min(100% - 2 * gutter, 1040px)`, centred.

## Radii

| Token | Value | Use |
| --- | --- | --- |
| `--r-sm` | 10px | Chips, small inputs |
| `--r-md` | 16px | Cards, findings |
| `--r-lg` | 22px | Panels, before/after frame |
| `--r-xl` | 28px | Hero input shell |
| `--r-pill` | 999px | Buttons |

Field shell and its button share one pill: the input is a glass capsule, the
button sits inside it on desktop and below it on mobile.

## Motion

Short, one-directional, never looping. Springs are approximated with CSS easings:

```
--ease-out: cubic-bezier(.16, 1, .3, 1);      /* enter, settle */
--ease-in-out: cubic-bezier(.65, 0, .35, 1);  /* move */
--dur-1: 120ms;  /* press feedback */
--dur-2: 220ms;  /* colour, opacity */
--dur-3: 420ms;  /* layout, reveal */
```

Rules:

- Press feedback starts on pointer-down: `transform: scale(.985)` in 120 ms.
- Reveal on scroll: opacity 0 to 1 and 12 px rise, once, `--dur-3`. Never
  animate large surfaces while scrolling.
- The before/after slider is direct manipulation: 1:1 with the finger, no
  transition on the divider while dragging, and the split stays where the
  finger leaves it.
- Hover effects exist only inside `@media (hover: hover)`.
- `prefers-reduced-motion: reduce`: no transform, no rise, only a 200 ms
  opacity cross-fade. The slider still works, it just stops easing.
- `prefers-reduced-transparency: reduce`: glass becomes solid `--bg-soft`,
  blur removed.
- Never put fixed or sticky UI over a button. The header scrolls away.

## Components

**Button, primary.** Pill, 56 px tall (min 44), `--accent` background on dark
with `--accent-ink` text; full width under 480 px. Label is a verb in plain
English: "Audit my site", "See the upgrade", "Join the waitlist".

**Button, quiet.** Transparent, 1 px `--line`, `--text` label, same height.

**Field.** Glass capsule, 1 px `--line-strong`, 16 px inner padding, 56 px tall,
label above at `--t-small`, hint below. Focus: 2 px `--accent` ring, offset 3 px.
Error text is one line, calm, in `--high`; never red flash, never shake.

**Finding.** Glass card, radius `--r-md`, one severity dot, title at `--t-h3`,
one line of why, one line of what to do. Grouped under severity headings with a
count. No accordions: everything is readable at a glance.

**Score.** Huge number, `--accent` only when the score is 80 or more, otherwise
`--text`. A ring is drawn with one small canvas: 2 px stroke, one sweep on load,
no animation after. Under the number: one plain sentence.

**Before/after.** 3:4 portrait frame on a phone (a screen you can read), 4:3 on wide
screens, radius `--r-lg`, 1 px `--line-strong`, two live panes, vertical divider
with a 44 px grab handle. Label chips "Before" and "After" sit at the bottom
corners of the frame.

## Copy

Simple English, short sentences, active voice. No jargon ("SSRF" stays in code).
Numbers are exact: "19 EUR". One idea per line. Errors say what happened and
what to do next, never blame the visitor.

## Owner console

The console is a private extension of the same system, not a second brand.

- **One room per job.** Overview, Wall, Waitlist, Inbox and Settings are tabs;
  only one panel is visible. Numbers are large enough to read at arm's length,
  with tabular figures and a serif display face.
- **Gold only for meaning.** The hero visit number, chart lines, the after score
  and the active tab use `--accent`. Everything else is text and hairlines.
- **Glass as a layer.** Metric cards, charts and the gate use the existing glass
  surface. On a phone the metric grid is two columns and every control is at
  least 44 px tall.
- **Privacy is a visual rule.** No email appears outside the waitlist, no IP and
  no key appear anywhere. The gate says this in one short line.
- **JavaScript off.** A `<noscript>` block carries the numbers as a definition
  list; the Worker fills the values from the signed session before the page is
  sent. The charts and controls need JavaScript and say so.
- **Live, quietly.** One small green dot and a 60 second refresh. No ticker, no
  looping motion. Reduced motion stops the pulse.

## Accessibility floor

- Contrast: text at 4.5:1 or better against its own surface.
- Focus ring on every interactive element, 2 px, visible on both themes.
- Slider: `role="slider"`, `aria-valuemin/max/now`, arrow keys, Home and End.
- Live regions announce the audit result and the waitlist confirmation.
- Icons are inline SVG with `aria-hidden="true"`; no icon font.
- Touch targets 44 px or more, with 8 px of space between them.
