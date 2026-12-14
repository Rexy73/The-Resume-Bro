import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// base "./" makes one build work from any URL (site root, GitHub Pages sub-folder, Netlify, Cloudflare...).
// Set BASE_PATH only if you want absolute paths, e.g. BASE_PATH=/resume-bro/ npm run build
export default defineConfig({ base: process.env.BASE_PATH || "./", plugins: [react()] });
