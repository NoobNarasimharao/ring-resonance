import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/ring-resonance/',
  // Include all parser modules up front so even the selected codec stays private.
  build: { assetsInlineLimit: 32000, rolldownOptions: { output: { codeSplitting: false } } },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'local-only',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace(
          '<head>',
          `<head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none'; img-src data: 'self'; font-src data: 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; style-src 'self' 'unsafe-inline'">`,
        )
      },
    },
  ],
})
