import {demoRequest,demoSnapshot,demoPath} from './bank-demo.js'
import {reconcile,samplePlan} from './bank-ledger.js'
import {ensure,today} from './model.js'

const key='finsmart.demo.banks.v1'
// Remember only fixture identifiers, date keys and preset event names in this tab.
export function rememberBanks(links) {
  try {
    if(links.length)sessionStorage.setItem(key,JSON.stringify(demoRequest({day:today(),links}).links))
    else sessionStorage.removeItem(key)
    return true
  } catch {return false}
}
export function rememberedBanks() {
  try {
    const raw=sessionStorage.getItem(key)
    if(raw)return demoRequest({day:today(),links:JSON.parse(raw)}).links
  } catch {rememberBanks([])}
  return []
}

async function fetchDemo(input) {
  if(document.documentElement.dataset.bankDemo!=='local-api'||!navigator.onLine)return demoSnapshot(input)
  const control=new AbortController()
  const timer=setTimeout(()=>control.abort(),8000)
  try{
    const response=await fetch(demoPath,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(input),cache:'no-store',credentials:'omit',mode:'same-origin',redirect:'error',signal:control.signal})
    if(response.ok&&response.headers.get('content-type')?.startsWith('application/json'))return await response.json()
  } catch {
    // Return a generic error instead of exposing request or provider details.
  } finally{clearTimeout(timer)}
  throw new Error('Bank demo unavailable. Your last figures are unchanged. Try syncing again.')
}

export async function syncDemo(links,previous=null,provider=fetchDemo,day=today()){
  const request=demoRequest({day,links})
  const snapshot=await provider(request)
  ensure(snapshot?.mode==='demo','Only simulated accounts are supported.')
  const initial=previous||samplePlan(request.links[0].linkedOn)
  const next=reconcile(snapshot,request.links.map(x=>x.id),day,initial)
  return {data:next.data,bank:{links:request.links,accounts:next.accounts,asOf:next.asOf}}
}
