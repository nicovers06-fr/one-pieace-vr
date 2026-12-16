import {build} from 'esbuild'
import {readFile, writeFile} from 'node:fs/promises'
const result = await build({
  entryPoints:['src/main.ts'],format:'esm',bundle:true,target:'es2022',
  write:false,minify:true,legalComments:'eof',
  define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}
})
const source=result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')
let doc=await readFile('index.html','utf8')
const style=await readFile('src/style.css','utf8')
doc=doc.replace('<link rel="stylesheet" href="./src/style.css">',()=>'<style>'+style+'</style>')
const models=await Promise.all(['luffy','koby','alvida-v3'].map(async name=>
  '<script type="application/octet-stream" id="glb-'+name+'">'+
  (await readFile('public/models/'+name+'.glb')).toString('base64')+'</script>'
))
doc=doc.replace('<script type="module" src="./src/main.ts"></script>',()=>models.join('\n')+'\n<script type="module">'+source+'</script>')
await writeFile('East-Blue.html',doc)
console.log('East-Blue.html',doc.length)
