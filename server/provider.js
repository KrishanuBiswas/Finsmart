// Server boundary shared by the demo and a future authenticated integration.
// subject, connectionId and mode must come from trusted server context. The adapter
// owns provider credentials and resolves consent from an authoritative store.
import {ensure,isDate} from '../src/model.js'
import {reconcile} from '../src/bank-ledger.js'

const denied='No active permission to read this connection.'
const invalid='Invalid provider snapshot.'

export async function readBankSnapshot(adapter,{subject,connectionId,mode,day}) {
  ensure(typeof subject==='string'&&subject.length&&typeof connectionId==='string'&&connectionId.length&&
    ['demo','live'].includes(mode)&&isDate(day),denied)
  const grantCheck=async()=>{
    const grant=await adapter.resolveGrant({subject,connectionId})
    ensure(grant&&grant.subject===subject&&grant.connectionId===connectionId&&grant.mode===mode&&
      typeof grant.revision==='string'&&grant.revision.length&&grant.status==='active'&&
      Number.isSafeInteger(grant.expiresAt)&&grant.expiresAt>Date.now()&&
      grant.permissions?.balances===true&&grant.permissions?.transactions===true&&
      Array.isArray(grant.accountIds)&&grant.accountIds.length>0&&grant.accountIds.length<=100&&
      new Set(grant.accountIds).size===grant.accountIds.length&&
      grant.accountIds.every(id=>typeof id==='string'&&/^[A-Za-z0-9-]{1,26}$/.test(id)),denied)
    return {revision:grant.revision,ids:[...grant.accountIds].sort()}
  }
  const before=await grantCheck()
  const snapshot=await adapter.read({subject,connectionId,revision:before.revision,accountIds:[...before.ids],day})
  // A real provider may complete asynchronously. Check consent again before release.
  const after=await grantCheck()
  ensure(before.revision===after.revision&&JSON.stringify(before.ids)===JSON.stringify(after.ids),denied)
  ensure(snapshot?.mode===mode,invalid)
  reconcile(snapshot,after.ids,day)
  // Allowlist fields. Do not forward a raw provider response or account identifiers.
  const accounts=snapshot.accounts.map(({id,currency,openingPaise,balancePaise,transactions})=>({
    id,currency,openingPaise,balancePaise,
    transactions:transactions.map(({id,date,description,direction,amountPaise,sequence})=>
      ({id,date,description,direction,amountPaise,sequence}))
  }))
  return {version:1,mode,asOf:snapshot.asOf,accounts}
}
