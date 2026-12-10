import { defineConfig } from "vite";
export default defineConfig({
  server: {
    proxy: {
      "/api": "http://127.0.0.1:5173",
      "/funo-api": {
        target: "http://127.0.0.1:8001",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/funo-api/, ""),
      },
    },
    port: 5174,
  },
  build: { outDir: "dist/client" },
});
