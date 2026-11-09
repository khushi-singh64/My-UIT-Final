import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const frontendRoot = fileURLToPath(new URL(".", import.meta.url));
const sharedConfigRoot = fileURLToPath(new URL("../shared", import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { fs: { allow: [frontendRoot, sharedConfigRoot] } },
});
