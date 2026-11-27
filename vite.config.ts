import { defineConfig } from "vite"

export default defineConfig({
  // Relative asset paths, so the build works from any folder or sub-path.
  base: "./",
  build: { target: "es2023" }
})
