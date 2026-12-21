// A stateless, development-only fixture service. No provider keys or retained requests.
import {demoRequest,demoSnapshot,demoPath} from '../src/bank-demo.js'
import {readBankSnapshot} from './provider.js'
export {demoPath}
const limit=12*1024
export async function serveBankDemo(req,res) {
  const reply=(status,data)=>{
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',
      ...(status===405?{Allow:'POST'}:{})})
    res.end(JSON.stringify(data))
  }
  if(req.method!=='POST')return reply(405,{error:'POST required'})
  if(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return reply(403,{error:'Same origin only'})
  if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json')return reply(415,{error:'JSON required'})
  if(Number(req.headers['content-length'])>limit)return reply(413,{error:'Request too large'})
  try {
    const chunks=[]
    let size=0
    for await (const chunk of req) {
      size+=chunk.length
      if(size>limit)return reply(413,{error:'Request too large'})
      chunks.push(chunk)
    }
    const request=demoRequest(JSON.parse(Buffer.concat(chunks).toString('utf8')))
    // This disposable grant only exercises the contract against fictional fixtures.
    // A real adapter must never create permissions from a client request.
    const context={subject:'demo',connectionId:'sample',mode:'demo',day:request.day}
    const sampleGrant={...context,status:'active',revision:'fixture-1',expiresAt:Date.now()+60000,
      permissions:{balances:true,transactions:true},accountIds:request.links.map(x=>x.id)}
    const provider={resolveGrant:async()=>sampleGrant,read:async()=>demoSnapshot(request)}
    return reply(200,await readBankSnapshot(provider,context))
  } catch {
    if(!res.headersSent)reply(400,{error:'Invalid demo request'})
  }
}
