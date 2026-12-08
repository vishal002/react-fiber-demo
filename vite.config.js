import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// Relative base so the build works on GitHub Pages at /react-fiber-demo/
export default defineConfig({ plugins: [react()], base: "./" });
