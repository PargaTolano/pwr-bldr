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
    // matches any subdomain). APP_HOST: the host of the public address (008 research R19).
    allowedHosts: [
      "pwr-web",
      ".ngrok-free.app",
      ".ngrok-free.dev",
      ".ngrok.app",
      ".ngrok.io",
      ...(process.env.APP_HOST ? [process.env.APP_HOST] : []),
    ],
    // xfwd: the API delays repeated wrong passwords per caller address (008 FR-086).
    proxy: { "/api": { target: process.env.API_URL ?? "http://localhost:3000", xfwd: true } },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./tests/setup.ts",
    // Full-page tests run in parallel and take several seconds each on a loaded machine.
    testTimeout: 15000,
  },
});
