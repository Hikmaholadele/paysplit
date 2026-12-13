import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    // Fail the build instead of shipping an app that cannot reach the API.
    const { VITE_API_BASE_URL } = loadEnv(mode, process.cwd(), 'VITE_')
    if (!VITE_API_BASE_URL) {
      throw new Error('VITE_API_BASE_URL is not set. Set it in .env.local or in your hosting provider’s environment variables.')
    }
    if (!/^https?:\/\//.test(VITE_API_BASE_URL)) {
      throw new Error('VITE_API_BASE_URL must be an absolute http(s) URL, e.g. https://api.example.com')
    }
  }
  return {
    plugins: [react(), tailwindcss()],
  }
})
