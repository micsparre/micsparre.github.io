import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import tailwindcss from "@tailwindcss/vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import App from "./src/App";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "static-portfolio",
      transformIndexHtml(html, { server }) {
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
        const content = renderToStaticMarkup(createElement(App));
        return html.replace(root, () => `<div id="root">${content}</div>`);
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
