import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { fileURLToPath, URL } from "node:url";
export default defineConfig({ base: '/breezevalle/', plugins: [react(), tailwind(), viteSingleFile()], resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } } });
