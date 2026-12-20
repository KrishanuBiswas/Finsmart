import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blank, budgetStats, categories, filterRows, loanQuote, loanSchedule, paise, sum} from '../src/model.js'
import {asCsv, readCsv, paymentDraft, validate} from '../src/records.js'
import {billsThrough, spendingPlan, checkPurchase} from '../src/spending.js'

const expense={date:'2025-04-14',name:'Cafe',id:'cafe',category:'Food',type:'expense',amount:5000,note:''}
const header='Date,Description,Type,Category,Amount,Note'
test('CSV spending, purchase checker, filters and charts agree across category spelling',()=>{
  const d=blank('Test',400000)
  d.plan={payday:'2025-04-20',buffer:0,savings:0,protectGoals:false}
  d.budgets=[{id:'1',category:'Food',period:'monthly',amount:10000}]
  d.transactions=[expense,...readCsv(header+'\n2025-04-14,Brunch,expense,food,120,',[]).items]
  const date='2025-04-15'
  const [b]=budgetStats(d,'2025-04',date)
  assert.equal(b.spent,17000)
  assert.equal(filterRows(d.transactions,{category:'FOOD'}).length,2)
  assert.deepEqual(categories(d.transactions),[{name:'Food',amount:17000}])
  const r=checkPurchase(d,spendingPlan(d,date),1000,'food')
  assert.deepEqual(r.limits,[{period:'monthly',remaining:-8000}])
  assert.equal(readCsv(header+'\n2025-04-14,Brunch,expense,Food,120,',d.transactions).skipped,1)
  d.budgets.push({...d.budgets[0],category:'food',id:'2'})
  assert.throws(()=>validate(d),/already exists/)
})
test('v2 budget identities survive an update even for distinct Unicode spellings',()=>{
  const d=blank('Upgrade')
  d.budgets=['Caf\u00e9','Cafe\u0301','Water','Water '].map((category,i)=>({
    id:`old${i}`,category,amount:10000,period:'monthly'
  }))
  d.transactions=[{...expense,category:'CAF\u00c9'}]
  assert.deepEqual(validate(d),d)
  assert.deepEqual(budgetStats(d,'2025-04','2025-04-16').map(b=>b.spent),[5000,0,0,0])
})
test('Finsmart CSV reimports preserve spreadsheet-safe text and genuine apostrophes',()=>{
  for(const name of ['-Uber','+Topup','=1+1','@rent',"'Hello","'=something","''-foo"]){
    const tx={...expense,name,note:'-paid',category:'+Travel'}
    const csv=asCsv([tx])
    assert.ok(csv.includes('"\''+name+'"'))
    const copy=readCsv(csv,[]).items[0]
    assert.deepEqual({...copy,id:tx.id},tx)
    assert.equal(readCsv(csv,[tx]).skipped,1)
    assert.equal(asCsv([copy]),csv)
  }
})
test('payment reader rejects negations, truncated numbers and unsupported amounts',()=>{
  for(const text of ['Not paid ₹400','₹200 was not received','₹100 wasn’t credited','Paid ₹1.25.50','Paid ₹4 000','Paid ₹1.2k','Paid ₹2 lakh','Paid ₹1.3e5','Paid ₹2,2,000','Paid ₹10,200.99.01','paid ₹250, balance INR 25']){
    assert.throws(()=>paymentDraft(text),undefined,text)
  }
  assert.equal(paymentDraft('Paid INR 25,000.50.').amount,2500050)
  assert.equal(paymentDraft('Rs.1500 debited').amount,150000)
})
test('fractional rupee entries can start with a decimal point without losing precision',()=>{
  assert.equal(paise('.05'),5)
  assert.equal(paise('.5'),50)
  assert.throws(()=>paise('.001'))
})
test('repayment schedules fully reconcile with the quote even for long terms',()=>{
  for(const [amount,rate,months] of [[50000000,8.25,48],[1000000,30,600],[100000,8.25,48],[500000000,12,360],[1,12,365],[15001,0,45],[99999999999,100,600]]){
    const q=loanQuote(amount,rate,months),rows=loanSchedule({amount,rate,months})
    assert.equal(sum(rows,'principal'),amount)
    assert.equal(sum(rows,'payment'),q.total)
    assert.equal(sum(rows,'interest'),q.interest)
    assert.equal(rows.at(-1).balance,0)
    let balance=amount
    for(const row of rows) {
      assert.ok(row.interest>=0&&row.principal>=0)
      assert.ok(Math.abs(q.emi-row.payment)<=2)
      assert.equal(row.principal+row.interest,row.payment)
      balance-=row.principal
      assert.equal(row.balance,balance)
    }
  }
})
test('reminders and the planner include every unpaid occurrence once',()=>{
  const d=blank()
  d.plan={payday:'2025-04-30',buffer:0,savings:0,protectGoals:false}
  d.bills=[{id:'x',name:'Bill',category:'Bills',amount:15000,anchor:31,due:'2025-02-28',frequency:'monthly'}]
  const items=billsThrough(d,d.plan.payday)
  assert.equal(items[0].count,3)
  assert.equal(sum(items,'total'),45000)
  assert.equal(spendingPlan(d,'2025-04-23').due,45000)
})
