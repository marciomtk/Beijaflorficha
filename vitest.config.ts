import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  // Mesmo __APP_VERSION__ do vite.config.ts (a tela de login mostra a versão).
  define: {
    __APP_VERSION__: JSON.stringify(
      (
        JSON.parse(readFileSync(path.resolve(__dirname, "package.json"), "utf8")) as {
          version: string;
        }
      ).version,
    ),
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
