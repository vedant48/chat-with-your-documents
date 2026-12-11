import type { NextConfig } from "next";

/**
 * Two build shapes:
 * - default (`next dev` / `next build`): the normal App Router app.
 * - STATIC_EXPORT=1: a fully static export for Amplify Hosting. The document
 *   page lives at /documents and reads its id from the URL path, so the export
 *   needs no dynamic segment; hosting rewrites /documents/<id> to that page.
 */
const isStaticExport = process.env.STATIC_EXPORT === "1";

const turbopack = {
  rules: {
    "*.css": {
      loaders: ["@tailwindcss/turbopack"],
      as: "*.css",
    },
  },
};

const nextConfig: NextConfig = isStaticExport
  ? {
      output: "export",
      trailingSlash: true,
      images: { unoptimized: true },
      turbopack,
    }
  : {
      cacheComponents: true,
      partialPrefetching: true,
      experimental: {
        turbopackPluginRuntimeStrategy: "workerThreads",
      },
      turbopack,
      async rewrites() {
        return [{ source: "/documents/:id", destination: "/documents" }];
      },
    };

export default nextConfig;
