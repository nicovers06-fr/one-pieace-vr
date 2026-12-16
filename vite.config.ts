import { defineConfig } from 'vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
export default defineConfig(({mode})=>({
  base:'./',
  plugins:mode==='casque' ? [basicSsl()] : [],
  resolve:{dedupe:['three']},
  build:{target:'es2022', chunkSizeWarningLimit:3200},
}))
