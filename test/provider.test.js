import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readBankSnapshot} from '../server/provider.js'
import {demoSnapshot} from '../src/bank-demo.js'

const day='2026-12-20'
const ctx={subject:'demo-user',connectionId:'example',mode:'demo',day}
const contract=()=>({...ctx,permissions:{balances:true,transactions:true},accountIds:['grove'],
  expiresAt:Date.now()+60000,status:'active',revision:'a'})
const sample=()=>demoSnapshot({links:[{id:'grove',linkedOn:day,events:[]}],day})

test('missing, expired, revoked, incomplete and mismatched grants never start a bank read',async()=>{
  let count=0
  for(const invalid of [null,{...contract(),expiresAt:0},{...contract(),status:'revoked'},
    {...contract(),subject:'another-user'},{...contract(),connectionId:'wrong-link'},
    {...contract(),mode:'live'},{...contract(),permissions:{balances:true}},
    {...contract(),accountIds:[]},{...contract(),accountIds:['grove','grove']}]){
    const adapter={resolveGrant:async()=>invalid,read:async()=>{count++;return sample()}}
    await assert.rejects(()=>readBankSnapshot(adapter,ctx),/No active permission/)
  }
  assert.equal(count,0)
})
test('changes during a bank read block returning the snapshot',async()=>{
  for(const change of [{status:'revoked'},{accountIds:['tide']},{revision:'b'},{expiresAt:0}]) {
    const grant=contract()
    const adapter={resolveGrant:async()=>grant,read:async()=>{Object.assign(grant,change);return sample()}}
    await assert.rejects(()=>readBankSnapshot(adapter,ctx),/No active permission/)
  }
})
test('the adapter returns only normalized fields for authorized accounts in the expected mode',async()=>{
  const raw=sample()
  raw.hidden='unneeded'
  raw.accounts[0].privateMetadata='unneeded'
  raw.accounts[0].transactions[0].extraField='unneeded'
  const adapter={resolveGrant:async()=>contract(),read:async({accountIds,subject,revision})=>{
    assert.deepEqual(accountIds,['grove'])
    assert.equal(subject,ctx.subject)
    assert.equal(revision,'a')
    return raw
  }}
  const clean=await readBankSnapshot(adapter,ctx)
  assert.equal(JSON.stringify(clean).includes('unneeded'),false)
  assert.equal(clean.accounts[0].balancePaise,5331500)
  raw.mode='live'
  await assert.rejects(()=>readBankSnapshot(adapter,ctx),/Invalid provider snapshot/)
  raw.mode='demo'
  raw.accounts[0].id='tide'
  await assert.rejects(()=>readBankSnapshot(adapter,ctx),/incomplete/)
})
