// Fictional fixtures only. This module runs unchanged on the local Node server and offline.
import {ensure,isDate,shiftDay} from './model.js'

export const banks=[
  {id:'grove',name:'Grove Bank',type:'Salary',last4:'4821',glyph:'Trees'},
  {id:'tide',name:'Tideway Bank',type:'Savings',last4:'7053',glyph:'Waves'}
]
export const scenarios=[
  {id:'coffee',label:'Coffee',name:'Café Juniper',amount:18500,direction:'debit',glyph:'Coffee'},
  {id:'metro',label:'Metro ride',name:'Metro ticket',amount:6000,direction:'debit',glyph:'TrainFront'},
  {id:'market',label:'Groceries',name:'Freshmart groceries',amount:74950,direction:'debit',glyph:'ShoppingBasket'},
  {id:'income',label:'Freelance',name:'Freelance payout',amount:250000,direction:'credit',glyph:'BriefcaseBusiness'}
]
export const eventLimit=60
export const demoPath='/api/banking/demo/v1/sync'
// Days before linking, statement description, signed amount in paise.
// Closing balances are independent fixtures, checked against posted entries on import.
const statements={
  grove:{opening:1835000,balance:5331500,rows:[
    [26,'Metro recharge',-50000],[22,'Freshmart groceries',-165000],
    [18,'Monthly salary',5500000],[16,'Apartment rent',-1450000],
    [12,'Electricity bill',-120000],[9,'Bookshop',-75000],
    [6,'Weekend cinema',-45000],[3,'City pharmacy',-32000],
    [1,'Uber ride',-28500],[0,'Swiggy',-38000]
  ]},
  tide:{opening:3120000,balance:3707610,rows:[
    [25,'Internet bill',-89900],[20,'Freelance payout',850000],
    [14,'Metro recharge',-30000],[10,'Freshmart groceries',-94590],
    [5,'Music subscription',-11900],[2,'Lunch at Fern Café',-26000],[0,'Taxi ride',-10000]
  ]}
}
const only=(obj,fields)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>fields.includes(k))
const validDay=day=>isDate(day)&&day>='2000-01-01'&&day<='2099-12-31'
const invalid='Invalid bank demo selection. Reconnect a sample account.'
// Strictly limit what can go over the wire. No personal ledger, account numbers or credentials.
export function demoRequest(input) {
  ensure(only(input,['day','links'])&&validDay(input.day)&&Array.isArray(input.links)&&
    input.links.length>=1&&input.links.length<=banks.length,invalid)
  const seen=new Set()
  const order=new Set()
  const links=input.links.map(link=>{
    ensure(only(link,['id','linkedOn','events'])&&banks.some(b=>b.id===link.id)&&!seen.has(link.id)&&
      validDay(link.linkedOn)&&link.linkedOn<=input.day&&Array.isArray(link.events)&&link.events.length<=eventLimit,invalid)
    seen.add(link.id)
    let previous=link.linkedOn
    const events=link.events.map(event=>{
      ensure(only(event,['kind','day','sequence'])&&scenarios.some(x=>x.id===event.kind)&&
        Number.isSafeInteger(event.sequence)&&event.sequence>0&&event.sequence<=999999&&!order.has(event.sequence)&&
        validDay(event.day)&&event.day>=previous&&event.day<=input.day,invalid)
      previous=event.day
      order.add(event.sequence)
      return {kind:event.kind,day:event.day,sequence:event.sequence}
    })
    return {id:link.id,linkedOn:link.linkedOn,events}
  })
  return {day:input.day,links}
}
export function demoSnapshot(input) {
  const {links}=demoRequest(input)
  const accounts=links.map(({id,linkedOn,events})=>{
    const sample=statements[id]
    const transactions=sample.rows.map(([ago,description,value],index)=>({
      id:'p'+index,date:shiftDay(linkedOn,-ago),description,
      direction:value>0?'credit':'debit',amountPaise:Math.abs(value)
    }))
    let balancePaise=sample.balance
    for(const [index,event] of events.entries()){
      const {name,direction,amount}=scenarios.find(x=>x.id===event.kind)
      transactions.push({id:'e'+index,date:event.day,description:name,direction,amountPaise:amount,sequence:event.sequence})
      balancePaise+=direction==='credit'?amount:-amount
    }
    return {id,currency:'INR',openingPaise:sample.opening,balancePaise,transactions}
  })
  return {version:1,mode:'demo',asOf:new Date().toISOString(),accounts}
}
