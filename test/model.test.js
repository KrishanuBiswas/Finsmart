import {test} from 'node:test'
import assert from 'node:assert/strict'
import {monthRows,summary,history,paise,money,isDate,shiftMonth,shiftDay,budgetStats,payBill,loanQuote,loanSchedule,quote,splitBalances,filterRows,blank,uuid} from '../src/model.js'
import {validate,fromOriginal,readCsv,asCsv,paymentDraft} from '../src/records.js'
import {session,seal,unseal} from '../src/vault.js'
import {demoData} from '../src/demo.js'
import {entry} from '../src/forms.js'
import {balanceAt,openingBalance} from '../src/model.js'

const row=(date,amount=5,type='expense',name='Tea')=>({id:uuid(),date,amount,type,category:'Food',name,note:''})

test('rupee conversion is exact to paise and uses Indian digit grouping',()=>{
  assert.equal(paise('1.05'),105)
  assert.equal(paise('0.1')+paise('0.2'),30)
  assert.equal(money(12345678),'₹1,23,456.78')
  assert.equal(money(-53),'−₹0.53')
  assert.equal(paise('0',true),0)
  for(const v of ['-1','Infinity','1e2','1.111','NaN','0','','1000000000'])assert.throws(()=>paise(v))
})
test('opening balance is carried separately from income, expenses and net savings',()=>{
  const d=blank('User',openingBalance('-20.13'))
  d.transactions=[row('2024-03-03',3000,'income'),row('2024-04-30',500)]
  assert.equal(balanceAt(validate(d),'2024-03'),987)
  assert.equal(balanceAt(d,'2024-04'),487)
  assert.equal(summary(d.transactions).net,2500)
  assert.equal(openingBalance(''),0)
  assert.throws(()=>openingBalance('1.123'))
})
test('dates respect leap years, year boundaries and civil days',()=>{
  assert.ok(isDate('2024-02-29'))
  assert.equal(isDate('2025-02-29'),false)
  assert.equal(shiftMonth('2024-01',-1),'2023-12')
  assert.equal(shiftDay('2024-03-01',-1),'2024-02-29')
})
test('income, expense and savings reconcile with monthly charts',()=>{
  const rows=[row('2024-01-31',11),row('2024-02-01',79,'income'),row('2024-02-01',29)]
  assert.deepEqual(summary(rows),{income:79,expense:40,net:39,rate:49.4})
  assert.equal(summary(monthRows(rows,'2024-02')).net,50)
  assert.deepEqual(history(rows,'2024-02',3).map(x=>x.net),[0,-11,50])
  assert.equal(summary([]).rate,null)
})
test('filters handle inclusive dates, decimals, notes, order and type',()=>{
  const rows=[row('2024-04-03',500),row('2024-04-01',501),row('2024-04-04',505,'income')]
  rows[1].note='CASH'
  assert.deepEqual(filterRows(rows,{q:'cash',low:'5.01',high:'5.01'}),[rows[1]])
  assert.deepEqual(filterRows(rows,{from:'2024-04-01',to:'2024-04-03',sort:'largest'}),[rows[1],rows[0]])
  assert.deepEqual(filterRows(rows,{month:'2024-04',type:'income'}),[rows[2]])
})
test('weekly limit crosses months without counting income or adjoining weeks',()=>{
  const data=blank()
  data.budgets=['monthly','weekly'].map(period=>({id:uuid(),category:'Food',amount:100,period}))
  data.transactions=[row('2024-01-28'),row('2024-01-29'),row('2024-02-04'),row('2024-02-05',100),row('2024-02-01',80,'income')]
  assert.deepEqual(budgetStats(data,'2024-02','2024-02-02').map(b=>b.spent),[105,10])
  data.budgets.push({...data.budgets[0],id:uuid()})
  assert.throws(()=>validate(data),/already exists/)
})
test('recurring bill restores its anchored day and records each expense exactly once',()=>{
  const d=blank()
  d.bills=[{id:'bill',category:'Bills',name:'Internet',amount:1050,due:'2024-01-31',anchor:31,frequency:'monthly'}]
  payBill(d,'bill','2024-01-29')
  assert.equal(d.bills[0].due,'2024-02-29')
  payBill(d,'bill','2024-02-28')
  assert.equal(d.bills[0].due,'2024-03-31')
  assert.equal(summary(validate(d).transactions).expense,2100)
  d.bills[0].frequency='once'
  payBill(d,'bill','2024-03-30')
  assert.equal(d.bills.length,0)
  assert.throws(()=>payBill(d,'bill','2024-03-30'))
})
test('EMI, interest and amortization handle zero rates and residual paise',()=>{
  assert.deepEqual(loanQuote(100000,0,3),{emi:33333,total:100000,interest:0})
  assert.equal(loanQuote(10000000,12,12).emi,888488)
  for(const rate of [0,9.99,12]){
    const list=loanSchedule({amount:50000101,rate,months:60})
    assert.equal(list.reduce((n,x)=>n+x.principal,0),50000101)
    assert.equal(list.at(-1).balance,0)
    assert.equal(list.length,60)
  }
  assert.throws(()=>entry('loans',{name:'Loan',rate:'0',months:'10',amount:'10',paid:'11'}),/exceed/)
})
test('SIP, compound interest, tax, inflation and retirement use explicit assumptions',()=>{
  assert.equal(quote('sip',{amount:1000,rate:0,term:5}).total,60000)
  assert.equal(quote('compound',{amount:10000,rate:10,term:2}).total,12100)
  assert.equal(quote('inflation',{amount:10000,rate:5,term:2}).total,11025)
  assert.equal(quote('retirement',{amount:10000,rate:0,term:5,times:25}).total,3000000)
  assert.equal(quote('tax',{amount:10000,rate:10}).net,9000)
  assert.throws(()=>quote('sip',{amount:10000000,rate:100,term:80}),/range/)
})
test('splits conserve every paise, exclude settled items and isolate groups',()=>{
  const group={id:'g',members:['A','B','C']}
  const tx={group:'g',amount:100,payer:'A',settled:false}
  const balances=splitBalances(group,[tx,{...tx,settled:true},{...tx,group:'other'}])
  assert.deepEqual(balances.map(x=>x.balance),[66,-33,-33])
  assert.equal(balances.reduce((n,x)=>n+x.balance,0),0)
})
test('demo is valid on first, last and leap days and is separate from personal records',()=>{
  for(const day of ['2024-02-29','2025-04-01','2025-12-31']) {
    const d=validate(demoData(day))
    assert.ok(d.transactions.every(x=>x.date<=day))
    assert.equal(summary(monthRows(d.transactions,day.slice(0,7))).expense,3845000)
    assert.deepEqual(blank().transactions,[])
  }
})
test('payment excerpts produce a minimal draft and reject ambiguous alerts',()=>{
  assert.deepEqual(paymentDraft('Paid ₹275.50 via UPI'),{type:'expense',amount:27550})
  assert.deepEqual(paymentDraft('INR 1,25,200 credited'),{type:'income',amount:12520000})
  assert.deepEqual(paymentDraft('Rs. 1,234.10 debited'),{type:'expense',amount:123410})
  for(const v of ['Paid ₹85.00 available Rs. 90','₹200','OTP to pay ₹20','sent INR 5 pending','₹250 sent and received','paid ₹42.255','Rs 2,5 debited'])assert.throws(()=>paymentDraft(v))
})
test('CSV round trip preserves commas, Unicode and quotes and skips identical rows',()=>{
  const tx={...row('2024-02-29',111,'expense','Tea, "केरल"'),note:'two, please'}
  const csv=asCsv([tx,tx])
  const {items,skipped}=readCsv(csv,[])
  assert.equal(skipped,1)
  assert.deepEqual({...items[0],id:tx.id},tx)
  assert.equal(readCsv(csv,[tx]).skipped,2)
  assert.throws(()=>readCsv(csv.replace('2024-02-29','2024-03-40'),[]),/row 2/)
  assert.throws(()=>readCsv(csv.replace('1.11','-2'),[]),/row 2/)
  assert.throws(()=>readCsv('date,description\nbad,data',[]),/columns/)
  assert.ok(asCsv([{...tx,name:'=A1'}]).includes("'=A1"))
})
test('original Finsmart JSON imports rupees across all five exported collections',()=>{
  const old={transactions:[{description:'Entry',type:'income',amount:12.35,date:'2025-01-01',category:'Salary'}],budgets:[{category:'Food',period:'weekly',amount:15}],
    loans:[{name:'Car',type:'car',amount:1200,tenure:12,rate:0,paid:100,startDate:'2024-01-01'}],
    goals:[{name:'Travel',target:300,current:0}],investments:[{name:'Fund',type:'stocks',amount:50,currentValue:0,date:'2024-01-01'}]}
  const d=fromOriginal(old,'Personal')
  assert.deepEqual([d.transactions[0].amount,d.budgets[0].amount,d.goals[0].target,d.investments[0].value,d.loans[0].paid],[1235,1500,30000,0,10000])
  assert.throws(()=>fromOriginal({},'P'))
})
test('invalid, incomplete or duplicate records are rejected atomically',()=>{
  const data=blank(),tx=row('2024-01-01')
  for(const bad of [{id:'bad " id'},{amount:0},{type:'transfer'},{date:'2024-02-30'},{amount:1.2}])assert.throws(()=>validate({...data,transactions:[{...tx,...bad}]}))
  assert.throws(()=>validate({...data,transactions:[tx,tx]}))
  assert.throws(()=>validate({...data,transactions:null}))
  assert.deepEqual(validate({...data,password:'not imported'}),data)
})
test('encrypted backup round trip requires the correct password and accepts no damaged payload',async()=>{
  const data=blank('Sample owner')
  const pass='A testing password'
  const key=await session(pass),raw=await seal(data,key)
  assert.ok(!raw.includes(data.name)&&!raw.includes(pass))
  assert.notEqual(await seal(data,key),raw)
  assert.deepEqual((await unseal(raw,pass)).data,data)
  await assert.rejects(unseal(raw,'wrong password'))
  const doc=JSON.parse(raw)
  doc.payload='AAAA'+doc.payload.slice(4)
  await assert.rejects(unseal(JSON.stringify(doc),pass))
})
