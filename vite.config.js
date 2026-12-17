import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// /app-config.json: the public settings an app on the phone (Lumora) needs to
// add photos the same way the site does. All of these already ship inside the
// site's own code; this only puts them where another app can read them.
function appConfig(env) {
  return {
    name: 'memorybook-app-config',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'app-config.json',
        source: JSON.stringify({
          version: 1,
          site: 'https://memory-book-198de.web.app',
          firebase: {
            projectId: env.VITE_FIREBASE_PROJECT_ID || '',
            apiKey: env.VITE_FIREBASE_API_KEY || '',
            appId: env.VITE_FIREBASE_APP_ID || '',
          },
          cloudinary: {
            cloudName: env.VITE_CLOUDINARY_CLOUD_NAME || '',
            uploadPreset: env.VITE_CLOUDINARY_UPLOAD_PRESET || '',
            folderPrefix: 'memorybook/',
          },
          page: { width: 460, height: 640 },
        }, null, 2),
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_'))) }
  return { plugins: [react(), appConfig(env)] }
})
