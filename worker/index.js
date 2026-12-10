// Uplift — static site worker for Freebuff Sites.
// No server code: every file in /docs is served as it is.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // A page on a path without a file gets the 404 page, not a directory listing.
    const response = await env.ASSETS.fetch(request);
    if (response.status === 404) {
      const notFound = await env.ASSETS.fetch(new URL("/404.html", url.origin));
      if (notFound.ok) {
        return new Response(notFound.body, {
          status: 404,
          headers: notFound.headers,
        });
      }
    }
    return response;
  },
};
