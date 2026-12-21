import {test} from 'node:test'
import assert from 'node:assert/strict'
import {banks,demoSnapshot,demoRequest,demoPath,eventLimit,scenarios} from '../src/bank-demo.js'
import {classify,reconcile,samplePlan} from '../src/bank-ledger.js'
import {syncDemo} from '../src/bank-client.js'
import {balanceAt,budgetStats,summary,shiftDay} from '../src/model.js'
import {spendingPlan} from '../src/spending.js'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {serveBankDemo} from '../server/banking.js'

const day='2026-12-20'
const link=id=>({id,linkedOn:day,events:[]})
const input=()=>({day,links:banks.map(b=>link(b.id))})
const load=(links,previous=null,provider=demoSnapshot)=>syncDemo(links,previous,provider,day)
const event=(kind,sequence=1)=>({kind,day,sequence})
const cash=data=>balanceAt(data,day.slice(0,7))

test('bank summary, ledger and planner use the same closing balance, including paise',async()=>{
  const {bank,data}=await load(input().links)
  assert.deepEqual(bank.accounts.map(x=>x.count),[10,7])
  assert.equal(data.transactions.length,17)
  assert.equal(cash(data),9039110)
  assert.equal(spendingPlan(data,day).balance,9039110)
  assert.equal(data.opening+summary(data.transactions).net,9039110)
  assert.equal(data.transactions.find(x=>x.name==='Monthly salary').category,'Salary')
  assert.equal(data.transactions.find(x=>x.name==='Swiggy').category,'Food')
  assert.equal(data.transactions.find(x=>x.name==='Taxi ride').category,'Transport')
  assert.equal(classify('Unknown merchant','debit'),'Other')
  assert.equal(classify('Unknown sender','credit'),'Other')
})

test('a preset purchase updates the daily share and category budget once',async()=>{
  const links=[link('grove')]
  const {data:before}=await load(links)
  links[0].events.push(event('coffee'))
  const {data}=await load(links,before)
  assert.equal(cash(before),5331500)
  assert.equal(cash(data),5313000)
  assert.equal(spendingPlan(before,day).left-spendingPlan(data,day).left,18500)
  const spent=d=>budgetStats(d,'2026-12',day).find(x=>x.category==='Food').spent
  assert.equal(spent(data)-spent(before),18500)
  assert.deepEqual((await load(links,data)).data,data)
})

test('posted identities are account scoped, preserve repeated purchases and order across banks',async()=>{
  const {links}=input()
  links[0].events.push(event('metro',1),event('metro',3))
  links[1].events.push(event('income',2))
  const {data}=await load(links)
  assert.equal(cash(data),9039110+250000-12000)
  assert.equal(data.transactions.length,20)
  assert.deepEqual(data.transactions.slice(0,3).map(x=>x.id),['bank_grove_e1','bank_tide_e0','bank_grove_e0'])
  assert.equal(data.transactions[1].category,'Freelance')
  const reduced=await load([links[1]],data)
  assert.equal(cash(reduced.data),3707610+250000)
  assert.equal(reduced.data.transactions.length,8)
  assert.ok(reduced.data.transactions.every(x=>x.id.startsWith('bank_tide_')))
})

test('duplicate provider rows collapse by reference, conflicting duplicates reject the entire snapshot',()=>{
  const snap=demoSnapshot(input())
  const rows=snap.accounts[0].transactions
  rows.push({...rows[0]})
  const read=()=>reconcile(snap,['grove','tide'],day)
  assert.equal(read().data.transactions.length,17)
  rows.at(-1).amountPaise++
  assert.throws(read,/incomplete/)
})

test('category corrections, budgets and plan edits survive a resync while disconnected activity disappears',async()=>{
  const {links}=input()
  const {data}=await load(links)
  data.transactions[0].category='Travel'
  data.budgets[0].amount=888888
  data.plan.buffer=1000
  const next=await load(links,data)
  assert.deepEqual(next.data,data)
  const only=await load([links[0]],next.data)
  assert.equal(cash(only.data),5331500)
  assert.equal(only.data.transactions.length,10)
  assert.equal(only.data.plan.buffer,1000)
})

test('invalid amount, date, account, currency, response mode or partial results leave the last good ledger intact',async()=>{
  const {links}=input()
  const prior=(await load(links)).data
  const unchanged=structuredClone(prior)
  for(const breakIt of [
    s=>s.accounts.pop(),s=>s.accounts[1].id='grove',s=>s.accounts[0].currency='USD',
    s=>s.accounts[1].balancePaise++,s=>s.accounts[0].transactions[1].date='2030-01-01',
    s=>s.accounts[0].transactions[0].amountPaise=0.5,s=>s.accounts[0].transactions[0].direction='pending',
    s=>s.mode='live',s=>s.version=2,s=>s.asOf='invalid'
  ]) {
    await assert.rejects(()=>load(links,prior,req=>{
      const snap=demoSnapshot(req)
      breakIt(snap)
      return snap
    }))
    assert.deepEqual(prior,unchanged)
  }
})

test('only allowlisted simulation choices can enter a provider request',async()=>{
  let called=0
  for(const item of [
    [],[link('unknown')],[link('grove'),link('grove')],[{...link('grove'),password:'forbidden'}],
    [{...link('grove'),events:[{...event('coffee'),amount:25}]}],
    [{...link('grove'),events:[event('unlisted')]}],
    [{...link('tide'),events:[event('coffee'),event('income')]}],
    [{...link('tide'),events:[{...event('income'),day:shiftDay(day,1)}]}],
    [{...link('grove'),events:Array.from({length:eventLimit+1},(_,i)=>event('metro',i+1))}]
  ])await assert.rejects(()=>load(item,null,()=>called++))
  assert.equal(called,0)
  assert.throws(()=>demoRequest({...input(),records:samplePlan(day)}))
})

test('year and month boundaries keep posting dates stable, including a leap year',async()=>{
  for(const date of ['2027-01-01','2028-02-29','2028-03-01']){
    const links=[{id:'tide',linkedOn:date,events:[]}]
    const before=await syncDemo(links,null,demoSnapshot,date)
    const after=await syncDemo(links,before.data,demoSnapshot,shiftDay(date,1))
    assert.deepEqual(after.data,before.data)
    assert.equal(after.data.transactions[0].date,date)
    assert.equal(after.data.transactions.at(-1).date,shiftDay(date,-25))
    assert.equal(spendingPlan(after.data,shiftDay(date,1)).spent,0)
  }
})

test('all presets reconcile for each account even at the simulator limit',async()=>{
  for(const b of banks)for(const scenario of scenarios) {
    const initial=(await load([link(b.id)])).data
    const events=Array.from({length:eventLimit},(_,i)=>event(scenario.id,i+1))
    const {data}=await load([{...link(b.id),events}])
    assert.equal(cash(data),cash(initial)+eventLimit*scenario.amount*(scenario.direction==='debit'?-1:1))
    assert.equal(data.transactions.length,initial.transactions.length+eventLimit)
  }
})

test('the demo API only serves limited JSON requests and agrees with offline calculations',async()=>{
  const server=createServer(serveBankDemo).listen(0,'127.0.0.1')
  await once(server,'listening')
  try {
    const url='http://127.0.0.1:'+server.address().port+demoPath
    const post=(body,headers={})=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body})
    const req=input()
    req.links[1].events.push(event('market'))
    const response=await post(JSON.stringify(req))
    assert.equal(response.status,200)
    assert.equal(response.headers.get('cache-control'),'no-store')
    assert.deepEqual((await response.json()).accounts,demoSnapshot(req).accounts)
    assert.equal((await fetch(url)).status,405)
    assert.equal((await post('{}',{'Content-Type':'text/plain'})).status,415)
    assert.equal((await post('[')).status,400)
    assert.equal((await post(JSON.stringify({...req,extra:'ignored?'}))).status,400)
    assert.equal((await post(' '.repeat(13000))).status,413)
    assert.equal((await post('{}',{'Sec-Fetch-Site':'cross-site'})).status,403)
  }finally{server.close()}
})
