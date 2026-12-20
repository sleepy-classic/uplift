// Uplift — the one version the server functions report.
// package.json is the source of truth; the edge bundle inlines this value at
// build time because each function ships as one file.
import pkg from "../package.json" with { type: "json" };

export const UPLIFT_VERSION = pkg.version;
