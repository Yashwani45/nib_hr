import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = fs.realpathSync(path.dirname(fileURLToPath(import.meta.url)));
if (process.cwd() !== __dirname) {
  process.chdir(__dirname);
}

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "@vladmandic/face-api": path.resolve(__dirname, "node_modules/@vladmandic/face-api/dist/face-api.js"),
    },
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react/jsx-runtime", "react-router-dom"],
    exclude: ["html5-qrcode", "@vladmandic/face-api"],
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      onwarn(warning, warn) {
        if (warning.code === "SOURCEMAP_ERROR" || (warning.message && warning.message.includes("Sourcemap for"))) {
          return;
        }
        warn(warning);
      },
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("@vladmandic/face-api")) {
              return "vendor-faceapi";
            }
            if (id.includes("recharts")) {
              return "vendor-charts";
            }
            if (id.includes("html5-qrcode") || id.includes("jsqr")) {
              return "vendor-qrcode";
            }
          }
        }
      }
    }
  },
  server: {
    host: true,
    port: 5173,
    hmr: {
      host: "localhost",
      port: 5173,
    },
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
        secure: false,
      },
      "/public": {
        target: "http://localhost:5000",
        changeOrigin: true,
        secure: false,
      },
    },
  },
  preview: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
        secure: false,
      },
      "/public": {
        target: "http://localhost:5000",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
