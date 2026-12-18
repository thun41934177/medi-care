import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        // The body-animation clips are needed for Kumarn to move offline too.
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2,glb}"],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      manifest: {
        name: "Kumarn",
        short_name: "Kumarn",
        description: "Kumarn — a Thai-style care companion for older adults",
        theme_color: "#0b4a32",
        background_color: "#0b4a32",
        display: "standalone",
        start_url: "/",
        icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }],
      },
    }),
  ],
  server: { proxy: { "/api": "http://localhost:3001", "/ws": { target: "ws://localhost:3001", ws: true } } },
});
