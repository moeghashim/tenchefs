import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";

const HERE = import.meta.dirname;

const LOCAL_BOARD = "http://127.0.0.1:8080";

const BOARD = loadEnv("", HERE, "WORKBENCH_")["WORKBENCH_BOARD"] ?? LOCAL_BOARD;

export default defineConfig({
  base: "/assets/",
  build: {
    assetsDir: "",
    emptyOutDir: false,
    outDir: "../dist/web/assets",
    rolldownOptions: {
      input: "workbench.html",
      output: {
        assetFileNames: "workbench-[name]-[hash][extname]",
        chunkFileNames: "workbench-[name]-[hash].js",
        entryFileNames: "workbench-[hash].js",
      },
    },
  },
  clearScreen: false,
  logLevel: "warn",
  plugins: [tailwindcss()],
  publicDir: false,
  root: HERE,
  server: { proxy: { "/v1": { changeOrigin: true, target: BOARD } } },
});
