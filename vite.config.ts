import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5173 },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: { codeSplitting: { groups: [
        { name: 'engine-3d', test: /node_modules[\\/]three[\\/]/ },
        { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ }
      ] } },
    },
  },
})
