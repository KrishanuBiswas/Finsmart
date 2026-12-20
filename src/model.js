// Ledger amounts are integer paise. Dates are civil dates in the user's timezone.
export const pad = n => String(n).padStart(2, '0')
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`
export const today = () => dayKey()
export const currentMonth = () => today().slice(0,7)
export const asDate = iso => new Date(`${iso.length === 7 ? iso + '-01' : iso}T12:00:00`)
export const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && dayKey(asDate(s)) === s && s >= '1900-01-01' && s <= '9999-12-31'
export const monthName = (s, long = true) => asDate(s).toLocaleDateString('en-US',{month:long?'long':'short',year:'numeric'})
export const niceDate = (s, year = true) => asDate(s).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:year?'numeric':undefined})
export function shiftMonth(month, offset) {
  const d = asDate(month.slice(0,7))
  d.setMonth(d.getMonth()+offset)
  return dayKey(d).slice(0,7)
}
export function shiftDay(date, offset) {
  const d = asDate(date)
  d.setDate(d.getDate()+offset)
  return dayKey(d)
}
export const daysIn = month => new Date(...[+month.slice(0,4),+month.slice(5,7),0]).getDate()
export const dateIn = (month,day) => `${month}-${pad(Math.min(day, daysIn(month)))}`
export const monthsTo = (end,count) => Array.from({length:count}, (_,i)=>shiftMonth(end,i-count+1))
export const uuid = () => globalThis.crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join('')
export function ensure(test, message) {
  if (!test) throw new Error(message)
}
export const MAX = 99_999_999_999 // per entry in paise
export function paise(value,allowZero=false) {
  const s = String(value).trim().replace(/^\.(?=\d)/,'0.')
  ensure(/^\d+(?:\.\d{1,2})?$/.test(s),'Enter a rupee amount with up to two decimal places.')
  const [whole, fraction = ''] = s.split('.')
  const p = Number(whole)*100 + Number(fraction.padEnd(2,'0'))
  ensure(p >= (allowZero?0:1) && p<=MAX,'Amount must be '+(allowZero?'zero or more':'positive')+' and below ₹1,00,00,00,000.')
  return p
}
const formatter = new Intl.NumberFormat('en-IN', {maximumFractionDigits:2})
const fractional = new Intl.NumberFormat('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})
export function money(p) {
  return `${p<0?'−':''}₹${(p%100?fractional:formatter).format(Math.abs(p)/100)}`
}
export function shortMoney(p) {
  const n=Math.abs(p)/100
  if (n<10000) return money(p)
  const [size,unit]=n>=1e7?[1e7,'Cr']:n>=1e5?[1e5,'L']:[1000,'k']
  return (p<0?'−':'')+'₹'+Number((n/size).toFixed(1))+unit
}
export const sum = (rows,key='amount') => rows.reduce((a,b)=>a+b[key],0)
export const percent = (n,d) => d ? Math.round(n/d*1000)/10 : 0
export const byDate = (a,b) => b.date.localeCompare(a.date)
export const expenses = ['Food','Groceries','Transport','Shopping','Housing','Bills','Entertainment','Health','Education','Travel','Investment','Loan','Other']
export const incomes = ['Salary','Freelance','Investment','Business','Refund','Other']
// Keep the v2 budget identity rule across limits, charts, imports and filters.
// Normalizing stored Unicode or whitespace would merge some existing budgets
// and prevent those workspaces from unlocking. Forms and CSV trim new input.
export const categoryKey=label=>label.toLowerCase()
export function distinctCategories(labels) {
  const result=new Map()
  for(const label of labels) {
    const key=categoryKey(label)
    if(!result.has(key))result.set(key,label)
  }
  return [...result.values()]
}
export const collectionNames = ['transactions','budgets','bills','goals','investments','loans','groups','splits']
export function blank(name='Personal',opening=0) {
  return {version:2,name,opening,plan:null,...Object.fromEntries(collectionNames.map(k=>[k,[]]))}
}
export function openingBalance(s='') {
  const raw=String(s).trim()||'0'
  const negative=raw.startsWith('-')
  return (negative?-1:1)*paise(negative?raw.slice(1):raw,true)
}
export function balanceAt(data,month) {
  return data.opening+summary(data.transactions.filter(t=>t.date.slice(0,7)<=month)).net
}
export function summary(rows) {
  let income=0,expense=0
  for (const tx of rows) {
    if (tx.type==='income') income+=tx.amount
    else expense+=tx.amount
  }
  return {income,expense,net:income-expense,rate:income?percent(income-expense,income):null}
}
export const monthRows = (rows,month) => rows.filter(t=>t.date.startsWith(month))
export function history(rows,month,count) {
  const map=new Map(monthsTo(month,count).map(m=>[m,[]]))
  for (const row of rows) map.get(row.date.slice(0,7))?.push(row)
  return Array.from(map,([month,items])=>({month,...summary(items)}))
}
export function categories(rows, key = 'category',amount='amount') {
  const sums=new Map()
  for (const x of rows) {
    const label=x[key],group=key==='category'?categoryKey(label):label
    if(!sums.has(group))sums.set(group,{name:label,amount:0})
    sums.get(group).amount+=x[amount]
  }
  return [...sums.values()].sort((a,b)=>b.amount-a.amount)
}
export function filterRows(rows,{month='',type='',category='',q='',from='',to='',low='',high='',sort='newest'}={}) {
  const text=q.trim().toLowerCase()
  const matchCategory=categoryKey(category)
  const matches=rows.filter(t=>t.date.startsWith(month) && (!type||t.type===type) &&
    (!category||categoryKey(t.category)===matchCategory) && (!from||t.date>=from) && (!to||t.date<=to) &&
    (low===''||t.amount>=Math.round(low*100)) && (high===''||t.amount<=Math.round(high*100)) &&
    `${t.name} ${t.category} ${t.note}`.toLowerCase().includes(text))
  const compare={newest:byDate,oldest:(a,b)=>byDate(b,a),largest:(a,b)=>b.amount-a.amount,smallest:(a,b)=>a.amount-b.amount}
  return matches.sort(compare[sort]||byDate)
}
export function budgetStats(data,month,asOf=today()) {
  const day=asOf.startsWith(month)?asOf:dateIn(month,daysIn(month))
  const start=shiftDay(day,-((asDate(day).getDay()+6)%7))
  const end=shiftDay(start,6)
  const monthly=new Map(),weekly=new Map()
  for (const row of data.transactions) {
    if (row.type!=='expense') continue
    const key=categoryKey(row.category)
    if (row.date.startsWith(month)) monthly.set(key,(monthly.get(key)||0)+row.amount)
    if (row.date>=start && row.date<=end) weekly.set(key,(weekly.get(key)||0)+row.amount)
  }
  return data.budgets.map(b=>{
    const spent=(b.period==='weekly'?weekly:monthly).get(categoryKey(b.category))||0
    return {...b,spent,remaining:b.amount-spent,used:percent(spent,b.amount),start,end}
  })
}
export function payBill(data,id,date) {
  const b=data.bills.find(x=>x.id===id)
  ensure(b,'This bill is no longer available.')
  data.transactions.unshift({id:uuid(),type:'expense',name:b.name,amount:b.amount,date,category:b.category,note:'Bill due '+b.due,billPayment:true})
  if (b.frequency==='once') data.bills=data.bills.filter(x=>x.id!==id)
  else b.due=dateIn(shiftMonth(b.due,{monthly:1,quarterly:3,yearly:12}[b.frequency]),b.anchor)
}
// Fixed-rate reducing-balance instalment, before rounding to paise.
function exactPayment(amount,rate,months) {
  const r=rate/1200
  return r===0?amount/months:amount*r/-Math.expm1(-months*Math.log1p(r))
}
export function loanQuote(amount,rate,months) {
  const emi=exactPayment(amount,rate,months)
  const total=Math.round(emi*months)
  return {emi:Math.round(emi),total,interest:total-amount}
}
export function loanSchedule(loan) {
  const rows=[]
  const {amount,rate,months}=loan
  const emi=exactPayment(amount,rate,months)
  const logRate=Math.log1p(rate/1200)
  const denominator=-Math.expm1(-months*logRate)
  const {interest:totalInterest}=loanQuote(amount,rate,months)
  let previous=amount,interestPaid=0
  for(let i=1;i<=months;i++) {
    // Price the remaining instalments directly. Feeding rounded payments back
    // into the balance compounds even a one-paisa error over a long loan.
    const fraction=rate===0?(months-i)/months:-Math.expm1(-(months-i)*logRate)/denominator
    const outstanding=amount*fraction
    const balance=Math.round(outstanding)
    const principal=previous-balance
    const cumulative=Math.round(emi*i-(amount-outstanding))
    const target=i===months?totalInterest:Math.min(totalInterest,Math.max(interestPaid,cumulative))
    const interest=target-interestPaid
    previous=balance
    interestPaid=target
    rows.push({month:i,payment:principal+interest,interest,principal,balance})
  }
  return rows
}
export function splitBalances(group,splits) {
  const members=group.members
  const values=members.map(()=>0)
  for(const item of splits) {
    if(item.group!==group.id || item.settled) continue
    const share=Math.floor(item.amount/members.length)
    members.forEach((name,i)=>{
      values[i]+=(name===item.payer?item.amount:0)-share-(i<item.amount%members.length?1:0)
    })
  }
  return members.map((name,i)=>({name,balance:values[i]}))
}
export function quote(kind,{amount,rate,term,times=1}) {
  // Inputs and outputs in paise, rate in percent, term in years except EMI (months).
  let total,cost=amount
  if(kind==='emi') return loanQuote(amount,rate,term)
  if(kind==='sip'){
    const r=rate/1200,n=term*12
    cost=amount*n
    total=r===0?cost:amount*(1+r)*Math.expm1(n*Math.log1p(r))/r
  } else if(kind==='retirement') total=amount*12*Math.pow(1+rate/100,term)*times
  else if(kind==='tax') return {total:Math.round(amount*rate/100),net:amount-Math.round(amount*rate/100)}
  else total=amount*Math.pow(1+rate/100/times,term*times)
  ensure(Number.isSafeInteger(Math.round(total)),'Try smaller inputs. This estimate exceeds the supported range.')
  return {total:Math.round(total),cost,interest:Math.round(total)-cost}
}
export function milestones(data) {
  return [
    ['First entry','Record a transaction',data.transactions.length>=1,'ReceiptText'],
    ['In the habit','Log 20 transactions',data.transactions.length>=20,'CalendarCheck'],
    ['A plan in place','Set your first budget',data.budgets.length>0,'Wallet'],
    ['Goal setter','Create a savings goal',data.goals.length>0,'Target'],
    ['Finish line','Reach a savings goal',data.goals.some(x=>x.current>=x.target),'Trophy'],
    ['Taking stock','Track an investment',data.investments.length>0,'ChartNoAxesCombined']
  ]
}
