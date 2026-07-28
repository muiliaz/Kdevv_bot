import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    // Accessed through an ngrok domain during local Telegram testing; Vite's
    // default host-header allowlist would otherwise reject those requests.
    allowedHosts: true,
    // Lets a single HTTPS tunnel (e.g. one free ngrok domain) serve both the
    // Mini App and the backend API/webhook during local testing — the browser
    // calls same-origin "/api" and "/bot", Vite forwards them to the Nest server.
    proxy: {
      "/api": "http://localhost:3000",
      "/bot": "http://localhost:3000",
    },
  },
});
