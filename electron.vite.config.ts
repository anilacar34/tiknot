import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'electron-vite'

// Bütün paketler devDependency: her şey out/ içine gömülür, AppImage'a node_modules girmez.
export default defineConfig({
  main: {},
  preload: {},
  renderer: { plugins: [vue()] },
})
