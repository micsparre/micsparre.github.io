import { createServer, defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import tailwindcss from "@tailwindcss/vite";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "static-portfolio",
      async transformIndexHtml(html, { server }) {
        // Keep React Fast Refresh during development. The published page needs no runtime.
        if (server) {
          return [{
            tag: "script",
            attrs: { type: "module", src: "/src/main.tsx" },
            injectTo: "body",
          }];
        }

        const root = '<div id="root"></div>';
        if (!html.includes(root)) throw new Error("Missing portfolio root");
        // Load components through Vite without making them config dependencies.
        const renderer = await createServer({
          mode: "production",
          cacheDir: "node_modules/.vite-static",
          appType: "custom",
          server: { middlewareMode: true, watch: null, hmr: false },
        });
        try {
          const { default: App } = await renderer.ssrLoadModule("/src/App.tsx");
          // Preserve React's text-node boundaries and the original font spacing.
          const content = renderToString(createElement(App));
          return html.replace(root, () => `<div id="root">${content}</div>`);
        } finally {
          await renderer.close();
        }
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
