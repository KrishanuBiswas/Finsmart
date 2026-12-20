import test from 'node:test'
import assert from 'node:assert/strict'
import {blank,shiftDay,payBill,uuid} from '../src/model.js'
import {validate} from '../src/records.js'
import {spendingPlan,billCount,checkPurchase} from '../src/spending.js'
import {entry} from '../src/forms.js'
import {session,seal,unseal} from '../src/vault.js'

const day='2026-12-28'
const plan=(extra={})=>({payday:'2027-01-01',buffer:10000,savings:20000,protectGoals:false,...extra})
const workspace=()=>({...blank('Example',130000),plan:plan()})
const bill=(due,frequency='monthly',amount=10000)=>({name:'Rent',id:uuid(),due,frequency,anchor:+due.slice(8),amount,category:'Housing'})
const tx=(date,amount,type='expense')=>({id:uuid(),date,name:'Lunch',amount,type,category:'Food',note:''})
test('old records open without a plan and an expired plan does not simulate a payday',()=>{
  const d=workspace()
  const {plan:old,...legacy}=d
  assert.equal(spendingPlan(validate(legacy),day).state,'new')
  assert.equal(spendingPlan(d,old.payday).state,'expired')
  assert.equal(spendingPlan(d,'2027-01-02').state,'expired')
  assert.equal(d.transactions.length,0)
})
test('normal spending reduces the estimate exactly and future income never increases it',()=>{
  const d=workspace()
  d.transactions.push(tx('2026-12-30',3000000,'income'))
  assert.equal(spendingPlan(d,day).left,25000)
  d.transactions.push(tx(day,2011),tx(day,300))
  const r=spendingPlan(validate(d),day)
  assert.equal(r.left,22689)
  assert.equal(r.daily,25000)
  assert.equal(r.available,97689)
  assert.equal(r.days,4)
  assert.equal(spendingPlan(d,shiftDay(day,1)).daily,32563)
})
test('bill counts include arrears and payday, and respect rolling month-end anchors',()=>{
  assert.equal(billCount(bill('2026-12-31','once'),'2027-01-01'),1)
  assert.equal(billCount(bill('2026-12-31','monthly'),'2027-01-31'),2)
  assert.equal(billCount(bill('2026-12-31','monthly'),'2027-02-28'),3)
  assert.equal(billCount({...bill('2027-02-28'),anchor:31},'2027-03-30'),1)
  assert.equal(billCount(bill('2026-10-31','quarterly'),'2027-04-30'),3)
  assert.equal(billCount(bill('2024-02-29','yearly'),'2026-02-28'),3)
  assert.equal(billCount(bill('2027-01-02'),'2027-01-01'),0)
  const d=workspace()
  d.bills=[bill('2026-11-30'),bill('2027-01-01'),bill('2027-01-02')]
  assert.equal(spendingPlan(d,day).due,30000)
})
test('settling an included bill never reduces the everyday allowance again',()=>{
  const d=workspace()
  d.bills=[bill(day)]
  const before=spendingPlan(d,day)
  payBill(d,d.bills[0].id,day)
  const saved=validate(d)
  const after=spendingPlan(saved,day)
  assert.equal(before.left,after.left)
  assert.equal(after.spent,0)
  assert.equal(after.due,0)
  const row=saved.transactions[0]
  assert.equal(entry('transactions',{...row,amount:'100'},row).billPayment,true)
  assert.equal(entry('transactions',{...row,amount:'100'}).billPayment,undefined)
})
test('goal balances are opt-in, and a shortfall is explicit with no negative allowance',()=>{
  const d=workspace()
  d.goals=[{id:'goal',name:'Laptop',category:'Other',current:112345,target:200000,deadline:''}]
  assert.equal(spendingPlan(d,day).goals,0)
  d.plan.protectGoals=true
  const r=spendingPlan(validate(d),day)
  assert.equal(r.goals,112345)
  assert.equal(r.gap,12345)
  assert.equal(r.left,0)
  assert.equal(checkPurchase(d,r,500,'Food').gap,12845)
})
test('a preview compares both budget periods and never posts an expense',()=>{
  const d=workspace()
  d.budgets=['monthly','weekly'].map((period,i)=>({category:'Food',amount:10000+i*15000,period,id:uuid()}))
  const r=spendingPlan(d,day)
  const preview=checkPurchase(d,r,15000,'Food')
  assert.equal(preview.left,10000)
  assert.equal(preview.tomorrow,28333)
  assert.deepEqual(preview.limits.map(l=>l.remaining),[-5000,10000])
  assert.equal(checkPurchase(d,r,39000,'Food').overToday,14000)
  assert.equal(checkPurchase(d,r,110000,'Food').gap,10000)
  assert.deepEqual(d.transactions,[])
  assert.equal(spendingPlan(d,day).left,25000)
  d.transactions.push(tx(day,15000))
  assert.equal(spendingPlan(d,day).left,preview.left)
  assert.equal(spendingPlan(d,shiftDay(day,1)).left,preview.tomorrow)
})
test('payday tomorrow and a leap day use whole calendar days and round down',()=>{
  const d=workspace()
  d.plan.payday='2028-03-01'
  const last=spendingPlan(d,'2028-02-29')
  assert.equal(last.days,1)
  assert.equal(checkPurchase(d,last,10000,'Other').tomorrow,null)
  const r=spendingPlan(d,'2028-02-27')
  assert.equal(r.days,3)
  assert.equal(r.daily,33333)
  assert.throws(()=>checkPurchase(d,r,-1,'Other'))
})
test('invalid plan fields fail and encrypted backups preserve the plan and bill markers',async()=>{
  const d=workspace()
  for(const bad of [{payday:'2027-02-29'},{buffer:-2},{savings:1.5},{protectGoals:'yes'}]){
    assert.throws(()=>validate({...d,plan:plan(bad)}))
  }
  d.bills=[bill(day,'once')]
  payBill(d,d.bills[0].id,day)
  const password='test-only password'
  const raw=await seal(d,await session(password))
  assert.ok(!raw.includes('protectGoals'))
  assert.deepEqual((await unseal(raw,password)).data,d)
})
