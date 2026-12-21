import {createServer} from 'node:http'
import {readFile,readdir} from 'node:fs/promises'
import {extname} from 'node:path'
import {demoPath,serveBankDemo} from '../server/banking.js'

const port=Number(process.env.PORT||4317)
const files=new Set((await readdir('dist')).filter(name=>!name.startsWith('_')))
const headers=Object.fromEntries((await readFile('dist/_headers','utf8')).trim().split('\n').slice(1).map(line=>{
  const i=line.indexOf(':')
  return [line.slice(0,i).trim(),line.slice(i+1).trim()]
}))
const types={'.html':'text/html; charset=utf-8','.ico':'image/x-icon','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json','.js':'application/javascript; charset=utf-8'}
export const server=createServer(async(req,res)=>{
  if(req.url===demoPath)return serveBankDemo(req,res)
  const path=req.url.split('?')[0].slice(1)||'index.html'
  if(!files.has(path)||!['GET','HEAD'].includes(req.method)) {res.writeHead(404);res.end();return}
  try{
    let body=await readFile('dist/'+path)
    // Only this loopback server supplies the mock API. Static hosts need no routes.
    if(path==='index.html')body=body.toString().replace('<html lang="en">','<html lang="en" data-bank-demo="local-api">')
    res.writeHead(200,{...headers,'Content-Type':types[extname(path)]||'application/octet-stream'})
    res.end(req.method==='HEAD'?undefined:body)
  } catch {res.writeHead(500);res.end()}
})
server.listen(port,'127.0.0.1',()=>console.log('Finsmart at http://127.0.0.1:'+server.address().port+'/'))
