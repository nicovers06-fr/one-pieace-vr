import {defineConfig} from 'vite'
export default defineConfig({
  base:'./',
  resolve:{dedupe:['three']},
  build:{outDir:'../dist/v2',emptyOutDir:true,target:'es2022',chunkSizeWarningLimit:2500}
})
