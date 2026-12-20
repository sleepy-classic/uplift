// Uplift — sharpen a builder prompt on the device. Pure text helpers and a
// small panel controller. No network call and no build starts from here.

const DEFAULT_LINES = {
  business: "Business: {answer}",
  audience: "Who it is for: {answer}",
  final: "Use realistic content and a phone-first layout.",
};

function clean(value) {
  return String(value ?? "").replace(/\s+/g, " ").replace(/^[\s,;.!?-]+|[\s,;.!?-]+$/g, "").trim();
}

/** Pull a business description and an audience out of the visitor's own words. */
export function extractPromptAnswers(prompt) {
  const raw = String(prompt ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return { business: "", audience: "" };

  let audience = "";
  let rest = raw;
  const patterns = [
    /(?:^|[\s,;])(?:for|für|fur|para|pour)\s+([^,.;!?\n]{2,90})/i,
    /([^,.;!?\n]{2,90}?)\s+için\b/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(raw);
    if (!match) continue;
    const candidate = clean(match[1]);
    if (!candidate || /^(?:example|instance|me|us|you|it|them|free|now|lunch|breakfast|dinner|sale|rent)\b/i.test(candidate)) continue;
    audience = candidate.slice(0, 90).trim();
    rest = clean(raw.slice(0, match.index) + " " + raw.slice(match.index + match[0].length));
    break;
  }

  const clauses = rest.split(/[,.;!?\n]+/).map(clean).filter(Boolean);
  let business = clauses[0] || "";
  if (
    clauses.length > 1 &&
    business.split(/\s+/).length <= 6 &&
    clauses[1].split(/\s+/).length <= 14 &&
    /^(?:a|an|the|ein|eine|einen|un|una|uno|une|uma|o|bir)\b/i.test(clauses[1])
  ) {
    business = `${business}, ${clauses[1]}`;
  }
  business = business.replace(/^(?:please\s+)?(?:make|build|create)\s+(?:me\s+)?(?:a\s+)?(?:website|site)\s+(?:for|about)\s+/i, "");
  if (business.length > 140) business = business.slice(0, 140).replace(/\s+\S*$/, "").trim();

  return { business, audience };
}

/** Keep the visitor's words first, then the optional lines, then the layout ask. */
export function sharpenPrompt(prompt, answers = {}, lines = {}) {
  const own = String(prompt ?? "").trim();
  const business = String(answers.business ?? "").trim();
  const audience = String(answers.audience ?? "").trim();
  const template = {
    business: String(lines.business || DEFAULT_LINES.business),
    audience: String(lines.audience || DEFAULT_LINES.audience),
    final: String(lines.final || DEFAULT_LINES.final),
  };
  const parts = [];
  if (own) parts.push(own);
  if (business) parts.push(template.business.replace("{answer}", business));
  if (audience) parts.push(template.audience.replace("{answer}", audience));
  parts.push(template.final);
  return parts.join("\n\n");
}

function focus(element) {
  try {
    element?.focus?.({ preventScroll: true });
  } catch {
    try {
      element?.focus?.();
    } catch {
      // A non-browser DOM may not implement focus.
    }
  }
}

function showNearest(element) {
  try {
    element?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  } catch {
    // A non-browser DOM may not implement scrollIntoView.
  }
}

function fireInput(element) {
  const doc = element?.ownerDocument;
  const EventCtor = doc?.defaultView?.Event || globalThis.Event;
  if (typeof EventCtor === "function") {
    element.dispatchEvent(new EventCtor("input", { bubbles: true }));
  }
}

/** Wire the in-page prompt panel. It only reads and writes the page fields. */
export function initSharpen({ root = document, brief, lines = () => ({}) } = {}) {
  const openButton = root.querySelector("[data-sharpen-open]");
  const panel = root.querySelector("[data-sharpen-panel]");
  if (!openButton || !panel || !brief) return null;

  const stepOne = panel.querySelector('[data-sharpen-step="1"]');
  const stepTwo = panel.querySelector('[data-sharpen-step="2"]');
  const resultBox = panel.querySelector("[data-sharpen-result]");
  const businessInput = panel.querySelector("[data-sharpen-business]");
  const audienceInput = panel.querySelector("[data-sharpen-audience]");
  const resultInput = panel.querySelector("[data-sharpen-result-text]");
  const backButton = panel.querySelector("[data-sharpen-back]");
  const nextButton = panel.querySelector("[data-sharpen-next]");
  const useButton = panel.querySelector("[data-sharpen-use]");
  const keepButton = panel.querySelector("[data-sharpen-keep]");
  if (
    !stepOne ||
    !stepTwo ||
    !resultBox ||
    !businessInput ||
    !audienceInput ||
    !resultInput ||
    !nextButton ||
    !useButton ||
    !keepButton
  ) {
    return null;
  }

  const doc = root.ownerDocument || root;
  let step = 1;

  function fitResult() {
    if (typeof resultInput.scrollHeight !== "number" || resultInput.scrollHeight <= 0) return;
    resultInput.style.height = "auto";
    const border = Math.max(0, resultInput.offsetHeight - resultInput.clientHeight);
    const needed = resultInput.scrollHeight + border;
    resultInput.style.height = `${Math.min(Math.max(needed, 160), 360)}px`;
  }

  function setStep(next, target) {
    step = next;
    stepOne.hidden = next !== 1;
    stepTwo.hidden = next !== 2;
    resultBox.hidden = next !== 3;
    if (backButton) backButton.hidden = next !== 2;
    nextButton.hidden = next === 3;
    useButton.hidden = next !== 3;
    if (next === 3) fitResult();
    if (target) focus(target);
    showNearest(panel);
  }

  function closePanel() {
    panel.hidden = true;
    openButton.setAttribute("aria-expanded", "false");
    focus(brief);
    showNearest(brief);
  }

  function showPanel() {
    const found = extractPromptAnswers(brief.value || "");
    businessInput.value = found.business;
    audienceInput.value = found.audience;
    resultInput.value = "";
    resultInput.style.height = "";
    panel.hidden = false;
    openButton.setAttribute("aria-expanded", "true");
    setStep(1, businessInput);
  }

  function rewrite() {
    resultInput.value = sharpenPrompt(
      brief.value || "",
      { business: businessInput.value, audience: audienceInput.value },
      lines(),
    );
    setStep(3, resultInput);
  }

  function goNext() {
    if (step === 1) setStep(2, audienceInput);
    else if (step === 2) rewrite();
  }

  function goBack() {
    if (step === 2) setStep(1, businessInput);
  }

  function useResult() {
    brief.value = resultInput.value;
    fireInput(brief);
    closePanel();
  }

  function keepOwn() {
    closePanel();
  }

  openButton.addEventListener("click", () => {
    if (panel.hidden) showPanel();
    else closePanel();
  });
  nextButton.addEventListener("click", goNext);
  backButton?.addEventListener("click", goBack);
  useButton.addEventListener("click", useResult);
  keepButton.addEventListener("click", keepOwn);
  resultInput.addEventListener("input", fitResult);
  panel.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    if (event.target === businessInput) {
      event.preventDefault();
      if (step === 1) goNext();
    } else if (event.target === audienceInput) {
      event.preventDefault();
      if (step === 2) goNext();
    }
  });
  doc.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      closePanel();
    }
  });

  panel.hidden = true;
  openButton.setAttribute("aria-expanded", "false");

  return {
    open: showPanel,
    close: closePanel,
    next: goNext,
    back: goBack,
    rewrite,
    use: useResult,
    keep: keepOwn,
    get step() {
      return step;
    },
  };
}
