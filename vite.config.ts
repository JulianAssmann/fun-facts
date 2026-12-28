import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// `vite build` makes the website in dist/. `vite build --mode claude` makes the version for claude.ai in
// dist-claude/, where Claude connects the players instead of PeerJS.
export default defineConfig(({ mode }) => ({
  base: "./", // works in any folder, such as <user>.github.io/fun-facts/
  plugins: [
    react(),
    {
      name: "host",
      transformIndexHtml: {
        order: "pre",
        handler: (html: string) => (mode === "claude" ? html.replace("hosts/web.tsx", "hosts/claude.tsx") : html),
      },
    },
  ],
  build: {
    outDir: mode === "claude" ? "dist-claude" : "dist",
    license: { fileName: "licences.md" }, // of the bundled libraries; those of the fonts are in public/
  },
}));
