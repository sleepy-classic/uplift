// Uplift — the design system every built page follows.
// One file, read by the rule builder and by the model prompt. Change a token
// here and every new page changes with it.

export const DESIGN_SYSTEM = {
  type: {
    body: "clamp(1rem, .96rem + .16vw, 1.08rem)",
    h1: "clamp(2.55rem, 8.8vw, 5.4rem)",
    h2: "clamp(1.8rem, 4.3vw, 3.2rem)",
    h3: "clamp(1.02rem, 1.8vw, 1.22rem)",
    small: ".84rem",
    line: "1.6",
  },
  space: [4, 8, 12, 16, 24, 32, 48, 72, 96],
  measure: "66ch",
  accent: "one accent from the owner's own colours",
  glass: "only on cards that sit over the scene, never on every block",
  target: "44px",
  focus: "2px solid var(--accent-text), offset 3px",
  motion: "prefers-reduced-motion: reduce turns it off",
  alt: "every image has real alt text",
};

export const DESIGN_SYSTEM_CSS = `
:root{--step--1:.84rem;--step-0:1rem;--step-1:clamp(1.06rem,2vw,1.22rem);--step-2:clamp(1.3rem,2.6vw,1.6rem);--step-3:clamp(1.8rem,4.3vw,3.2rem);--step-4:clamp(2.55rem,8.8vw,5.4rem);--space-1:4px;--space-2:8px;--space-3:12px;--space-4:16px;--space-5:24px;--space-6:32px;--space-7:48px;--space-8:72px;--space-9:96px;--measure:66ch;--target:44px}
`;

// Fixed opening block shared by every model prompt. Never put a date, a random
// id or per-build data in it: providers cache this exact prefix.
export const MODEL_PROMPT_PREFIX = [
  "You are Uplift's website writer for small business pages.",
  "Use only the facts in the customer page. Never invent a price, time, address, person, review or award.",
  "Keep every fact and every working part exact. Write in the page's own language.",
].join("\n");

export const DESIGN_SYSTEM_PROMPT = [
  "DESIGN SYSTEM — every built page follows this, without exception:",
  "- Type scale: body 1rem to 1.08rem, h1 clamp(2.55rem, 8.8vw, 5.4rem), h2 clamp(1.8rem, 4.3vw, 3.2rem), h3 1.02rem to 1.22rem. Line height 1.6 for body, 1.04 for headings.",
  "- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 72, 96 px. Use the scale, not random values.",
  "- One accent colour from the owner's own colours. Use it for the primary action, the active tab and the focus ring. Do not add a second accent.",
  "- Maximum line length 66ch for body text. Full-width sections with a real grid inside, never a narrow column in a wide empty band.",
  "- Glass panels only where they help: the header, one hero card, one facts card. Do not make every block glass.",
  "- Every link, button, tab and form control is at least 44 px tall.",
  "- Every focusable element has a visible focus ring: 2px solid var(--accent-text), offset 3px.",
  "- Every image has real alt text. Decorative shapes use aria-hidden.",
  "- Motion stops when the phone asks for less: @media (prefers-reduced-motion: reduce).",
  "- The first screen is a full-height hero. The page has at least six real sections and is never shorter than three phone screens.",
].join("\n");
