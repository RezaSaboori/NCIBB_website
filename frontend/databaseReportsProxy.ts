import type { ProxyOptions } from "vite";

export function databaseReportsProxy(
  apiOrigin: string,
): Record<string, ProxyOptions> {
  const root = "/api/database-reports/";

  function reportProxy(name: string, port: number, ws = false) {
    const prefix = `${root}${name}/`;
    const options: ProxyOptions = {
      target: `http://127.0.0.1:${port}`,
      changeOrigin: true,
      ws,
      rewrite: (url) => url.slice(prefix.length - 1),
      async bypass(request, response) {
        const headers = {
          cookie: request.headers.cookie ?? "",
          "sec-fetch-site": request.headers["sec-fetch-site"] ?? "none",
        };
        const authorization = await fetch(
          new URL(`${root}authorize/${name}/`, apiOrigin),
          {
            headers,
            redirect: "error",
            signal: AbortSignal.timeout(3_000),
          },
        ).catch(() => null);

        if (authorization?.status === 204) {
          delete request.headers.cookie;
          delete request.headers.authorization;
          response?.setHeader("Cache-Control", "no-store");
          response?.setHeader(
            "Content-Security-Policy",
            "frame-ancestors 'self'",
          );

          return;
        }
        if (!response) return false;
        response.statusCode = authorization?.status === 403 ? 403 : 503;
        response.setHeader("Cache-Control", "no-store");
        response.end();

        return request.url;
      },
    };

    return [prefix, options] as const;
  }

  return Object.fromEntries([
    reportProxy("achilles", 8182),
    reportProxy("dqd", 3838, true),
  ]);
}
