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
        blog: resolve(fileURLToPath(new URL(".", import.meta.url)), "blog.html"),
        contribute: resolve(fileURLToPath(new URL(".", import.meta.url)), "contribute.html"),
        pricing: resolve(fileURLToPath(new URL(".", import.meta.url)), "pricing.html"),
        postWhyBelluCodeIsDifferent: resolve(fileURLToPath(new URL(".", import.meta.url)), "why-bellu-code-is-different.html"),
        postBelluScanUnifiesSecurityChecks: resolve(fileURLToPath(new URL(".", import.meta.url)), "bellu-scan-unified-security-scanner.html"),
        postFirstSecurityFirstCodingAgent: resolve(fileURLToPath(new URL(".", import.meta.url)), "blog/first-security-first-coding-agent.html"),
        securityIntelligenceGraph: resolve(fileURLToPath(new URL(".", import.meta.url)), "security-intelligence-graph.html"),
      },
    },
  },
});
