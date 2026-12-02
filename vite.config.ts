import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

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
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
