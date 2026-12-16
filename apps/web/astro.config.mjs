// @ts-check
import { defineConfig } from "astro/config";
import sanity from "@sanity/astro";
import sitemap from "@astrojs/sitemap";
import { loadEnv } from "vite";
import { fileURLToPath } from "url";

const root = fileURLToPath(new URL(".", import.meta.url));
const env = loadEnv(process.env.NODE_ENV ?? "development", root, "");

// Pages that must stay out of the sitemap: redirects, internal references and drafts.
const sitemapExcluded = [/^\/$/, /^\/ds\/?$/, /^\/404\/?$/, /^\/es\/(about|contact|prueba-a)\/?$/];

export default defineConfig({
  site: env.SITE_URL || "https://www.cacaoandavocado.co",
  output: "static",
  integrations: [
    sitemap({
      filter: (page) => !sitemapExcluded.some((pattern) => pattern.test(new URL(page).pathname)),
      // Match the canonical URLs, which carry no trailing slash.
      serialize: (item) => ({ ...item, url: item.url.replace(/(?<=[^/])\/$/, "") }),
    }),
    sanity({
      projectId: env.SANITY_PROJECT_ID,
      dataset: env.SANITY_DATASET || "production",
      apiVersion: env.SANITY_API_VERSION || "2025-02-19",
      useCdn: (env.SANITY_USE_CDN || "true") === "true",
    }),
  ],
});
