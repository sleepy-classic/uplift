// Uplift — one small speed chip. It only speaks when both first-paint
// numbers are real and the new page is faster. No number, no chip.

export function speedGain(before, after) {
  const first = Number(before);
  const second = Number(after);
  if (!Number.isFinite(first) || !Number.isFinite(second) || first <= 0 || second <= 0) return null;
  const gain = (first - second) / 1000;
  if (gain < 0.05) return null;
  return Math.round(gain * 10) / 10;
}

export function speedChip(before, after, template = "{seconds} s faster") {
  const gain = speedGain(before, after);
  if (gain === null) return "";
  return template.replace("{seconds}", gain.toFixed(1));
}
