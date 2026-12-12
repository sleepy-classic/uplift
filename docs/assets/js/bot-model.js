// Uplift 1.41.2 — the bot page model. The command rows come straight from the
// bot's own definitions; this file only groups, searches and formats them.

export const BOT_WALL_EMPTY = "No pages on the wall yet.";
export const BOT_CHECKS_EMPTY = "No checks yet.";
export const BOT_SEARCH_EMPTY = "No commands match that search.";

function clean(value) {
  return String(value ?? "").trim().toLowerCase();
}

/** Keep the group order and filter each group by name, EN or DE text. */
export function filterGroups(groups, query) {
  const needle = clean(query).replace(/^\/+/, "");
  if (!needle) return groups;
  return groups
    .map((group) => ({
      ...group,
      commands: group.commands.filter((command) =>
        [command.name, command.en, command.de].some((value) => clean(value).includes(needle)),
      ),
    }))
    .filter((group) => group.commands.length > 0);
}

export function countCommands(groups) {
  return groups.reduce((total, group) => total + group.commands.length, 0);
}

/**
 * Only a real table value becomes a number. A missing or zero table shows its
 * empty line instead of a zero that looks like an achievement.
 */
export function botMetrics(data) {
  const wall = Math.max(0, Number(data?.wall) || 0);
  const checks = Math.max(0, Number(data?.checks?.total) || 0);
  return [
    { key: "wall", value: wall > 0 ? wall : null, empty: BOT_WALL_EMPTY },
    { key: "checks", value: checks > 0 ? checks : null, empty: BOT_CHECKS_EMPTY },
  ];
}

export function allMetricsEmpty(metrics) {
  return metrics.every((metric) => metric.value === null);
}
