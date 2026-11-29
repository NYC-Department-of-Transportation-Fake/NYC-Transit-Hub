import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

// Vite configuration
export default defineConfig({
  plugins: [react(), tailwindcss()],

  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,

    // Allow cross-origin OAuth popup communication.
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    },

    // Forward API requests to the Spring Boot backend.
    proxy: {
      "/api": "http://localhost:8080",
    },
  },

  preview: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    },

    proxy: {
      "/api": "http://localhost:8080",
    },
  },
});
