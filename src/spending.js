import {dateIn, shiftMonth, shiftDay, today, summary, sum, ensure, isDate, MAX, budgetStats, categoryKey} from './model.js'

// Date keys describe local calendar days. Count those days, independent of DST.
const dayNumber=key=>Date.parse(key+'T00:00:00Z')/86400000
const monthNumber=key=>Number(key.slice(0,4))*12+Number(key.slice(5,7))
export function cleanPlan(plan) {
  if(plan==null) return null
  ensure(isDate(plan.payday)&&[plan.savings,plan.buffer].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX)&&typeof plan.protectGoals==='boolean','Check the payday, savings and cash buffer in your spending plan.')
  return {payday:plan.payday,savings:plan.savings,buffer:plan.buffer,protectGoals:plan.protectGoals}
}
export function planDates(day=today()) {
  return {min:shiftDay(day,1),max:shiftDay(day,366),suggested:dateIn(shiftMonth(day,1),1)}
}
// Include overdue instalments and payday itself. The order of incoming and outgoing
// payments on payday is unknown. Compute occurrence counts without expanding long histories.
export function billCount(bill,end) {
  if(bill.due>end)return 0
  if(bill.frequency==='once')return 1
  const interval={monthly:1,quarterly:3,yearly:12}[bill.frequency]
  const repeat=Math.floor((monthNumber(end)-monthNumber(bill.due))/interval)
  if(repeat===0)return 1
  const last=dateIn(shiftMonth(bill.due,repeat*interval),bill.anchor)
  return repeat+(last<=end?1:0)
}
export function billsThrough(data,end) {
  return data.bills.filter(b=>b.due<=end).map(b=>{
    const count=billCount(b,end)
    return {...b,count,total:b.amount*count}
  }).sort((a,b)=>a.due.localeCompare(b.due))
}
export function spendingPlan(data,day=today()) {
  const plan=data.plan
  if(!plan)return {state:'new'}
  const days=dayNumber(plan.payday)-dayNumber(day)
  if(days<=0)return {state:'expired',payday:plan.payday}
  const bills=billsThrough(data,plan.payday)
  const due=sum(bills,'total')
  const goals=plan.protectGoals?sum(data.goals,'current'):0
  const balance=data.opening+summary(data.transactions.filter(x=>x.date<=day)).net
  const spent=sum(data.transactions.filter(x=>x.date===day&&x.type==='expense'&&!x.billPayment))
  const held=due+goals+plan.savings+plan.buffer
  const available=balance-held
  if(![held,available,available+spent].every(Number.isSafeInteger)) return {state:'range'}
  // Restore today's everyday expenses before dividing. Paying ₹100 then reduces
  // today's amount by exactly ₹100, even if the dashboard is reopened.
  const daily=Math.max(0,Math.floor((available+spent)/days))
  const left=Math.max(0,daily-spent)
  const gap=Math.max(0,-available)
  return {state:'active',...plan,day,days,bills,due,goals,balance,spent,held,available,daily,left,gap}
}
export function checkPurchase(data,plan,amount,category) {
  ensure(plan.state==='active'&&Number.isSafeInteger(amount)&&amount>0&&amount<=MAX,'Enter a valid purchase amount.')
  const available=plan.available-amount
  ensure(Number.isSafeInteger(available),'Check your bill amounts and dates.')
  const limits=budgetStats(data,plan.day.slice(0,7),plan.day).filter(b=>categoryKey(b.category)===categoryKey(category))
    .map(b=>({period:b.period,remaining:b.remaining-amount}))
  return {
    left:Math.max(0,plan.left-amount),gap:Math.max(0,-available),
    overToday:Math.max(0,plan.spent+amount-plan.daily),
    tomorrow:plan.days>1?Math.max(0,Math.floor(available/(plan.days-1))):null,
    limits
  }
}
