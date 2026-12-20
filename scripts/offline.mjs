import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'

const root = fileURLToPath(new URL('../',import.meta.url))
const read = name => readFileSync(join(root,name),'utf8')
const icon = 'data:image/svg+xml;base64,'+readFileSync(join(root,'public/box.svg')).toString('base64')
const result=await build({
  root, configFile:false, plugins:[react()],logLevel:'error',publicDir:false,
  define:{'process.env.NODE_ENV':'"production"'},
  build:{
    write:false,target:'es2022',minify:true,cssCodeSplit:false,assetsInlineLimit:5e6,
    lib:{entry:'src/main.tsx',name:'KhoTwin',formats:['iife']},
  },
})
const output=(Array.isArray(result)?result[0]:result).output
const chunks=output.filter(x=>x.type==='chunk')
const css=output.filter(x=>x.fileName.endsWith('.css')).map(x=>x.source).join('\n')
assert.equal(chunks.length,1)
assert.ok(css.length>10000)
assert.ok(!/url\((?!['"]?data:)/i.test(css),'Found a font or asset that was not inlined')
const js = chunks[0].code.replaceAll('/box.svg',icon).replace(/<\/script/gi,'<\\/script')
const deps=['react','react-dom','papaparse','three','lucide-react','html-to-image','@fontsource/be-vietnam-pro','@fontsource/ibm-plex-mono']
const notices=deps.map(dep=>dep+'\n'+read('node_modules/'+dep+'/LICENSE')).join('\n\n')
const html=read('index.html').replace('/box.svg',icon)
  .replace('<script type="module" src="/src/main.tsx"></script>',()=>'<script>'+js+'</script>')
  .replace('</head>',()=>'<style>'+css+'</style>\n</head>')
  .replace('</html>',()=>'</html>\n<!--\n'+notices.replaceAll('--','- -')+'\n-->\n')
assert.ok(!html.includes('/src/main.tsx') && !html.includes('/box.svg') && !html.includes('/samples/'))
mkdirSync(join(root,'output'),{recursive:true})
writeFileSync(join(root,'output/KhoTwin.html'),html)
writeFileSync(join(root,'output/THIRD-PARTY-NOTICES.txt'),notices)
if(existsSync(join(root,'dist'))) {
  writeFileSync(join(root,'dist/KhoTwin.html'),html)
  writeFileSync(join(root,'dist/THIRD-PARTY-NOTICES.txt'),notices)
}
console.log('Offline bundle ready: output/KhoTwin.html ('+Math.round(Buffer.byteLength(html)/1024)+' KiB)')
