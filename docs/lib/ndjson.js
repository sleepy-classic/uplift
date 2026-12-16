// Uplift — read a small NDJSON progress stream.
// Each line is one object: { type: "progress", stage, status }, then either
// { type: "done", payload } or { type: "error", error, status }.
// Returns null when the response is not an NDJSON stream, so older function
// deployments that answer with one JSON body keep working unchanged.

export async function readNdjson(response, onProgress = null) {
  const type = response.headers.get("content-type") || "";
  if (!type.includes("application/x-ndjson") || !response.body || typeof response.body.getReader !== "function") {
    return null;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let payload = null;
  let failure = null;

  const handle = (line) => {
    const text = line.trim();
    if (!text) return;
    let event;
    try {
      event = JSON.parse(text);
    } catch {
      return;
    }
    if (!event || typeof event !== "object") return;
    if (event.type === "progress") {
      try {
        onProgress?.(event);
      } catch {
        /* progress is cosmetic and must never stop the stream */
      }
      return;
    }
    if (event.type === "done") {
      payload = event.payload ?? null;
      return;
    }
    if (event.type === "error") {
      failure = event;
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value || new Uint8Array(), { stream: true });
    let cut = buffer.indexOf("\n");
    while (cut >= 0) {
      handle(buffer.slice(0, cut));
      buffer = buffer.slice(cut + 1);
      cut = buffer.indexOf("\n");
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) handle(buffer);

  if (failure) {
    const error = new Error(failure.error?.message || "The request did not finish.");
    error.code = failure.error?.code || "";
    error.status = Number(failure.status) || 0;
    error.stream = true;
    throw error;
  }
  if (payload === null) {
    const error = new Error("The answer ended before the page arrived.");
    error.stream = true;
    throw error;
  }
  return payload;
}
