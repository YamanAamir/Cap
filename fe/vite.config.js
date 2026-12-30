import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const buildId = Date.now().toString(36)

// version.json tells open and cached pages which version is live (see src/lib/freshReload.js).
const versionFile = () => ({
  name: 'version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: buildId }) })
  },
})

// https://vite.dev/config/
export default defineConfig({
  // Older Safari and Chrome cannot parse newer JavaScript and would show an empty page. CSS keeps Vite's default.
  build: {
    target: ['es2020', 'chrome87', 'edge88', 'firefox78', 'safari14'],
    cssTarget: ['chrome107', 'edge107', 'firefox104', 'safari16'],
  },
  define: { __BUILD_ID__: JSON.stringify(buildId) },
  plugins: [react(), tailwindcss(), versionFile()],
  base: '/devstudentlife/'


})
