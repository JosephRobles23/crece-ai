import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

/**
 * Service worker (PWA). Disabled in development on purpose: a live SW during
 * `next dev` serves stale chunks and makes changes look like they did not apply.
 * Set `NEXT_PUBLIC_ENABLE_SW=true` to debug PWA behaviour locally.
 */
const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  /**
   * Allowlist of `public/` files to PRECACHE. Deliberately not `**\/*`.
   *
   * `public/mediapipe-wasm/` holds ~79 MB of WASM runtime; precaching it would
   * make every first visit — including users who never turn on on-device
   * inference, on mobile data — download all of it during service worker
   * install. It is runtime-cached on demand instead (see `src/app/sw.ts`).
   *
   * Listing what to include rather than what to skip fails closed: a new large
   * asset dropped into `public/` is not silently precached.
   */
  globPublicPatterns: ["*.png", "*.ico", "*.svg", "*.webp", "icons/**/*"],
  disable:
    process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_ENABLE_SW !== "true",
  // Going online must not force a reload: it would discard whatever the user
  // was typing in the assistant or in a reconciliation form.
  reloadOnOnline: false,
});

/**
 * Cross-origin isolation (COOP/COEP) unlocks SharedArrayBuffer, which the
 * WASM runtimes behind on-device inference may need for threaded execution.
 *
 * It is opt-in because `require-corp` breaks any cross-origin resource that
 * does not send CORP headers (Supabase Storage images, third-party embeds).
 * Enable it only once those are verified to send `Cross-Origin-Resource-Policy`.
 */
const crossOriginIsolated =
  process.env.NEXT_PUBLIC_ENABLE_CROSS_ORIGIN_ISOLATION === "true";

const nextConfig: NextConfig = {
  transpilePackages: ["@crece/ui"],

  /**
   * Keep the on-device inference runtimes out of the server bundle. They are
   * browser-only (loaded through guarded dynamic imports) and their Node
   * builds pull native bindings (`onnxruntime-node`) that must not be traced
   * into the Cloud Run/Vercel server output.
   */
  serverExternalPackages: ["@huggingface/transformers", "@mediapipe/tasks-genai"],

  /**
   * MediaPipe's GenAI bundle locates its own WASM/worker assets through a
   * dynamic expression, which webpack cannot trace statically ("Critical
   * dependency: the request of a dependency is an expression"). That is
   * expected here: the fileset path is supplied explicitly at runtime via
   * `FilesetResolver.forGenAiTasks(...)`, so nothing needs to be bundled.
   * Scoped to that one module and message — not a blanket suppression.
   */
  webpack: (config, { isServer }) => {
    config.ignoreWarnings = [
      ...(config.ignoreWarnings ?? []),
      {
        module: /@mediapipe[\\/]tasks-genai/,
        message: /Critical dependency: the request of a dependency is an expression/,
      },
    ];

    if (!isServer) {
      // ONNX Runtime Web and the MediaPipe WASM glue reference Node builtins
      // that never execute in the browser; stub them so bundling succeeds.
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }
    return config;
  },

  async headers() {
    if (!crossOriginIsolated) return [];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
