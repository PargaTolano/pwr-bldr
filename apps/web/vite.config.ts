import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    port: 5173,
    // pwr-web: the visual check (docker-compose.visual.yml). ngrok: tunnelled access (leading dot
    // matches any subdomain).
    allowedHosts: ["pwr-web", ".ngrok-free.app", ".ngrok-free.dev", ".ngrok.app", ".ngrok.io"],
    proxy: { "/api": process.env.API_URL ?? "http://localhost:3000" },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./tests/setup.ts",
    // Full-page tests run in parallel and take several seconds each on a loaded machine.
    testTimeout: 15000,
  },
});
