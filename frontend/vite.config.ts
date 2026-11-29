import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import tsconfigPaths from "vite-tsconfig-paths"

export default defineConfig({
  plugins: [react(), tsconfigPaths(), tailwindcss()],
  resolve: {
    dedupe: ["react", "react-dom"],
  },
  optimizeDeps: {
    entries: ["index.html"],
    include: [
      "@react-three/drei",
      "@react-three/fiber",
      "@react-three/postprocessing",
      "three",
      "three-stdlib",
    ],
  },
  server: {
    watch: {
      // The publisher stages independent builds inside this directory.
      ignored: ["**/.publish/**"],
    },
    proxy: {
      "/api": {
        target: process.env.NCIBB_API_ORIGIN || "http://127.0.0.1:8317",
        changeOrigin: true,
      },
    },
  },
})
