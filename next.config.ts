import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // Gazette (L4-03) : Chromium et Puppeteer chargés tels quels par Node, sans passer par le bundler
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  // Fichiers lus au moment du rendu, à inclure dans la fonction Vercel
  outputFileTracingIncludes: {
    // L'écran La Gazette (composition) et ses sous-routes
    "/gazette": [
      "./node_modules/@sparticuz/chromium/bin/**",
      "./node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-*.woff2",
      "./node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-*.woff2",
      "./node_modules/@fontsource/caveat/files/caveat-latin-*-normal.woff2",
      "./docs/ref_gazette/numero-exemple.html",
    ],
    "/gazette/**": [
      "./node_modules/@sparticuz/chromium/bin/**",
      "./node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-*.woff2",
      "./node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-*.woff2",
      "./node_modules/@fontsource/caveat/files/caveat-latin-*-normal.woff2",
    ],
    "/gazette/essai": ["./docs/ref_gazette/numero-exemple.html", "./docs/ref_gazette/photos/**"],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
