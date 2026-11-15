import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };

// Content Security Policy for production builds only (the dev server needs inline scripts for hot reload).
const csp: Plugin = {
  name: "csp",
  apply: "build",
  transformIndexHtml: (html) =>
    html.replace(
      "<head>",
      `<head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' http://127.0.0.1:* ws://127.0.0.1:*" />`
    ),
};

// The UI lives in web/. It runs inside Electron (dev server / file://) and,
// built with --mode replay, as the hosted demo site.
export default defineConfig({
  root: "web",
  base: "./",
  plugins: [react(), tailwindcss(), csp],
  define: { __APP_VERSION__: JSON.stringify(version) },
  resolve: {
    alias: {
      "@shared": fileURLToPath(new URL("./shared", import.meta.url)),
      "@": fileURLToPath(new URL("./web/src", import.meta.url)),
    },
  },
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  build: { outDir: "../dist/web", emptyOutDir: true },
});
