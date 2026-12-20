import { createServer } from 'node:http'
import { existsSync, createReadStream, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root=fileURLToPath(new URL('../dist/',import.meta.url))
const port=Number(process.env.PORT || 4173)
if (!existsSync(join(root,'index.html'))) {
  console.error('Chưa có dist. Chạy pnpm run build hoặc mở trực tiếp output/KhoTwin.html.')
  process.exit(1)
}
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml',
  '.woff':'font/woff','.woff2':'font/woff2','.csv':'text/csv','.txt':'text/plain'}
const server=createServer((req,res)=>{
  if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405);res.end();return}
  const path=req.url.split('?')[0]
  if(path==='/health') {res.writeHead(200,{'Content-Type':'application/json'});res.end('{"name":"KhoTwin","status":"ok"}');return}
  if(!/^\/(?:(?:assets|samples)\/)?[A-Za-z0-9_.-]+$/.test(path)&&path!=='/') {res.writeHead(404);res.end();return}
  const file=join(root,path==='/'?'index.html':path.slice(1))
  const type=types[extname(file)]
  if(!type||!existsSync(file)||!statSync(file).isFile()){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':type+(type.startsWith('text/')?'; charset=utf-8':''),
    'Content-Length':statSync(file).size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
  if(req.method==='HEAD')res.end()
  else createReadStream(file).on('error',()=>res.destroy()).pipe(res)
})
server.on('error',e=>{console.error(e.message);process.exitCode=1})
server.listen(port,'127.0.0.1',()=>console.log('KhoTwin: http://127.0.0.1:'+port+'/'))
