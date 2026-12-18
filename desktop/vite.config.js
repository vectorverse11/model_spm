import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Content Security Policy for the built app only (the dev server injects inline scripts).
const CSP = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; " +
            "font-src 'self' data:; connect-src *; script-src 'self'";
const csp = {
  name: "vmtm-csp",
  apply: "build",
  transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" }],
};

// base "./" so the built files load from file:// inside the desktop app.
export default defineConfig({ plugins: [react(), csp], base: "./", build: { outDir: "dist" } });
