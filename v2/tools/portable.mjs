import {build} from 'esbuild'
import {readFile,writeFile,readdir} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const result=await build({
  entryPoints:['src/main.ts'],format:'esm',bundle:true,target:'es2022',write:false,
  minify:true,legalComments:'eof',
  define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}
})
const read=file=>readFile(file,'utf8')
const encoded=async file=>(await readFile(file)).toString('base64')
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
let styles=await read('src/style.css')
for(const face of ['fraunces','outfit']){
  const file='fonts/'+face+'.woff2'
  styles=styles.replace('/'+file,'data:font/woff2;base64,'+await encoded('public/'+file))
  styles+='\n/* '+(await read('public/fonts/'+face+'-LICENSE.txt')).replaceAll('*/','* /')+' */\n'
}
let contents=''
for(const file of await readdir('public/models')){
  if(!file.endsWith('.glb'))continue
  contents+='<script type="application/octet-stream" id="glb-'+path.parse(file).name+'">'
    +await encoded('public/models/'+file)+'</script>\n'
}
const output=(await read('index.html'))
  .replace('<link rel="stylesheet" href="./src/style.css">',()=>'<style>'+styles+'</style>')
  .replace('<script type="module" src="./src/main.ts"></script>',()=>contents+'<script type="module">'+script+'</script>')
await writeFile('East-Blue-01.html',output)
console.log('East-Blue-01.html • '+(Buffer.byteLength(output)/1048576).toFixed(1)+' Mio')
