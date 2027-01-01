import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(fileURLToPath(new URL(".", import.meta.url)), "index.html"),
        changelog: resolve(fileURLToPath(new URL(".", import.meta.url)), "changelog.html"),
        contribute: resolve(fileURLToPath(new URL(".", import.meta.url)), "contribute.html"),
        brand: resolve(fileURLToPath(new URL(".", import.meta.url)), "brand.html"),
        pricing: resolve(fileURLToPath(new URL(".", import.meta.url)), "pricing.html"),
        contact: resolve(fileURLToPath(new URL(".", import.meta.url)), "contact.html"),
        belluIntel: resolve(fileURLToPath(new URL(".", import.meta.url)), "bellu-intel.html"),
        securityIntelligenceGraph: resolve(fileURLToPath(new URL(".", import.meta.url)), "security-intelligence-graph.html"),
        featureDemo: resolve(fileURLToPath(new URL(".", import.meta.url)), "feature-demo.html"),
        demo: resolve(fileURLToPath(new URL(".", import.meta.url)), "demo.html"),
      },
    },
  },
});
