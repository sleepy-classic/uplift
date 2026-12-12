// Uplift — the owner's answers before the build.
// The form asks five things. These functions clean the answers, keep them in
// the saved page and make a rebuild use the same choices.

export const FEATURE_OPTIONS = [
  "contact",
  "prices",
  "shop",
  "bookings",
  "hours",
  "gallery",
  "player",
  "blog",
  "settings",
];

export const TONES = ["calm", "bold", "playful", "premium"];

export const DEFAULT_ANSWERS = {
  colours: "keep",
  visuals: "keep",
  features: [],
  tone: "calm",
  lang: "",
  brief: "",
};

function answerClean(value, max = 600) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function langOf(value, fallback = "en") {
  const raw = answerClean(value, 12).toLowerCase();
  if (/^[a-z]{2}(-[a-z]{2,8})?$/.test(raw)) return raw;
  return fallback;
}

/** Clean one answer object. Unknown choices fall back to the safe default. */
export function normalizeAnswers(raw, page = {}) {
  const input = raw && typeof raw === "object" ? raw : {};
  const features = Array.isArray(input.features)
    ? [...new Set(input.features.map((item) => answerClean(item, 20).toLowerCase()).filter((item) => FEATURE_OPTIONS.includes(item)))]
    : [];
  return {
    colours: input.colours === "new" ? "new" : "keep",
    visuals: input.visuals === "new" ? "new" : "keep",
    features,
    tone: TONES.includes(input.tone) ? input.tone : "calm",
    lang: langOf(input.lang || page.lang || "en", langOf(page.lang || "en")),
    brief: answerClean(input.brief, 600),
  };
}

/** The form's preselection: only what the old page really has. */
export function answersFromFeatures(features = [], page = {}) {
  const kinds = new Set((features || []).map((item) => (typeof item === "string" ? item : item?.kind)).filter(Boolean));
  const picked = FEATURE_OPTIONS.filter((kind) => kinds.has(kind));
  return normalizeAnswers({ ...DEFAULT_ANSWERS, features: picked }, page);
}

/** A short, plain line for the result screen. */
export function answersLine(answers) {
  const value = normalizeAnswers(answers);
  const parts = [];
  if (value.colours === "new") parts.push("new palette");
  if (value.visuals === "new") parts.push("new visuals");
  if (value.features.length) parts.push(value.features.join(", "));
  if (value.tone !== "calm") parts.push(value.tone);
  if (value.brief) parts.push("your description");
  return parts.join(" · ");
}
