import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { readFileSync, writeFileSync } from "node:fs";
import { componentTagger } from "lovable-tagger";
import { fillHtml, fillText } from "./scripts/contact-placeholders.mjs";

/** Puts contacts from src/content/contacts.json into index.html and llms.txt. */
function contactPlaceholders(): Plugin {
  const contacts = () => JSON.parse(readFileSync(path.resolve(__dirname, "src/content/contacts.json"), "utf8"));
  let outDir = "";
  let isBuild = false;
  return {
    name: "contact-placeholders",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      isBuild = config.command === "build";
    },
    transformIndexHtml: { order: "pre", handler: (html) => fillHtml(html, contacts()) },
    // llms.txt comes from public/, which Vite copies as is.
    closeBundle() {
      if (!isBuild) return;
      const file = path.join(outDir, "llms.txt");
      writeFileSync(file, fillText(readFileSync(file, "utf8"), contacts()));
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  base: "/",
  build: {
    sourcemap: false,
  },
  server: {
    host: "::",
    // Extra dev hosts (e.g. sandbox previews): VITE_ALLOWED_HOSTS=host1,host2
    allowedHosts: (process.env.VITE_ALLOWED_HOSTS ?? "").split(",").filter(Boolean),
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), contactPlaceholders(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
