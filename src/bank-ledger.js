import {blank,ensure,isDate,MAX,shiftDay,summary,sum,byDate} from './model.js'
import {validate} from './records.js'

const merchantRules=[
  ['Groceries',/grocery|groceries|freshmart|supermarket|bigbasket/i],
  ['Food',/café|cafe|coffee|restaurant|swiggy|zomato|lunch/i],
  ['Transport',/\b(uber|taxi|ola|metro|bus|fuel)\b/i],
  ['Housing',/\brent\b/i],
  ['Bills',/electricity|internet|broadband|phone bill/i],
  ['Shopping',/bookshop|amazon|flipkart/i],
  ['Entertainment',/cinema|music subscription|netflix/i],
  ['Health',/pharmacy|hospital|clinic/i]
]
export function classify(description,direction) {
  if(direction==='credit'){
    if(/\bsalary\b|\bpayroll\b/i.test(description))return 'Salary'
    if(/freelance/i.test(description))return 'Freelance'
    return 'Other'
  }
  return merchantRules.find(([,rule])=>rule.test(description))?.[0]||'Other'
}
const idOk=value=>typeof value==='string'&&/^[a-zA-Z0-9-]{1,26}$/.test(value)
const cash=value=>Number.isSafeInteger(value)&&Math.abs(value)<=MAX
const problem='The bank update was incomplete. Nothing changed. Try syncing again.'

// Expect the complete set of posted entries from a common starting point to the supplied
// closing balance. Replace the snapshot atomically. Never append a repeated fetch.
export function reconcile(snapshot,expectedIds,day,previous=null) {
  ensure(snapshot?.version===1&&Array.isArray(snapshot.accounts)&&snapshot.accounts.length>0&&
    snapshot.accounts.length===expectedIds.length&&typeof snapshot.asOf==='string'&&
    Number.isFinite(Date.parse(snapshot.asOf))&&isDate(day),problem)
  const remaining=new Set(expectedIds)
  const old=new Map(previous?.transactions.map(tx=>[tx.id,tx.category]))
  const entries=[],accounts=[]
  for(const a of snapshot.accounts){
    ensure(a&&idOk(a.id)&&remaining.delete(a.id)&&a.currency==='INR'&&cash(a.openingPaise)&&
      cash(a.balancePaise)&&Array.isArray(a.transactions)&&a.transactions.length<=20000,problem)
    const seen=new Map(),rows=[]
    for(const t of a.transactions) {
      ensure(t&&idOk(t.id)&&isDate(t.date)&&t.date<=day&&typeof t.description==='string'&&
        t.description.trim()&&t.description.length<=80&&['credit','debit'].includes(t.direction)&&
        cash(t.amountPaise)&&t.amountPaise>0,problem)
      // Account and posting IDs together form the identity, even for identical purchases.
      const id='bank_'+a.id+'_'+t.id
      const sequence=t.sequence??0
      ensure(Number.isSafeInteger(sequence)&&sequence>=0,problem)
      const signature=JSON.stringify([t.date,t.direction,t.amountPaise,t.description,sequence])
      if(seen.has(id)){ensure(seen.get(id)===signature,problem);continue}
      seen.set(id,signature)
      const type=t.direction==='credit'?'income':'expense'
      rows.push({id,name:t.description.trim(),date:t.date,amount:t.amountPaise,type,sequence,
        category:old.get(id)||classify(t.description,t.direction),note:''})
    }
    ensure(a.openingPaise+summary(rows).net===a.balancePaise,
      'The statement and balance disagree. Nothing changed. Try syncing again.')
    entries.push(...rows)
    accounts.push({id:a.id,opening:a.openingPaise,balance:a.balancePaise,count:rows.length})
  }
  ensure(!remaining.size&&cash(sum(accounts,'opening'))&&cash(sum(accounts,'balance')),problem)
  entries.reverse().sort((a,b)=>byDate(a,b)||b.sequence-a.sequence)
  const data=validate({...(previous||blank()),opening:sum(accounts,'opening'),transactions:entries})
  return {data,accounts,asOf:snapshot.asOf}
}

// The simulator always starts with its own plan, never with personal records.
export function samplePlan(day) {
  const d=blank('Bank demo')
  d.plan={payday:shiftDay(day,14),savings:500000,buffer:300000,protectGoals:false}
  d.budgets=[['Food',4000],['Transport',2400],['Groceries',6000],['Shopping',4500]].map(([category,amount],i)=>
    ({id:'limit'+i,category,period:'monthly',amount:amount*100}))
  d.bills=[['Internet plan',899,4],['Music subscription',119,8]].map(([name,amount,offset],i)=>{
    const due=shiftDay(day,offset)
    return {id:'due'+i,name,amount:amount*100,due,frequency:'monthly',anchor:+due.slice(-2),category:'Bills'}
  })
  return d
}
