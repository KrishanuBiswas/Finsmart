import {money, today, niceDate, percent, paise, sum, ensure} from './model.js'
import {planDates, spendingPlan, checkPurchase} from './spending.js'
import {amountField, field, pick, columns, categoryList} from './forms.js'
import {icon, button, h, head, empty, link, cap, meter} from './ui.js'

const daysLabel=n=>`${n} day${n===1?'':'s'}`
const setupButton=(label='Set up plan')=>button('plan',label,'CalendarDays','primary')
const line=(key,value,cls='')=>`<div class="row plan-line"><span>${h(key)}</span><b class="${cls}">${h(value)}</b></div>`
const shortfall=p=>p.gap?`${money(p.gap)} short of covering bills and reserves`:p.spent>p.daily?`${money(p.spent-p.daily)} above today’s share`:''
export function planForm(data) {
  const {min,max,suggested}=planDates()
  const p=data.plan
  return `<p>Spread your available cash over today and the days before payday. Bills due on payday are included in case they arrive before your pay.</p>
    ${field('Next payday','payday',p?.payday>=min?p.payday:suggested,`required min="${min}" max="${max}"`,'date')}
    ${columns(amountField('Extra savings (₹)','savings',p?.savings??0,true),amountField('Cash buffer (₹)','buffer',p?.buffer??0,true))}
    <p class="hint">Keep these amounts aside until payday. Enter only money still included in your balance.</p>
    <label class="goal-check"><input type="checkbox" name="protectGoals" ${p?.protectGoals?'checked':''}>
    <span>Protect savings in goals <b>${money(sum(data.goals,'current'))}</b>
    <small>Include current and future goal balances only if they’re part of your recorded cash. Leave them out of extra savings above.</small></span></label>
    <p class="hint">Add rent, loan instalments and other commitments in Bills & reminders. The planner only reserves bills entered there.</p>`
}
export function readPlan(v) {
  const {min,max}=planDates()
  ensure(v.payday>=min&&v.payday<=max,'Choose a future payday within the next year.')
  return {payday:v.payday,buffer:paise(v.buffer,true),savings:paise(v.savings,true),protectGoals:v.protectGoals==='on'}
}
export function spendingStrip(s) {
  const p=spendingPlan(s.data)
  const active=p.state==='active'
  const masked=s.hidden
  const title=active?'Safe to spend today':p.state==='expired'?'Choose your next payday':'Safe to spend'
  const detail=active?`${daysLabel(p.days)} until payday · ${niceDate(p.payday,false)}`:p.state==='range'?'Check your bill amounts and due dates.':'Plan your daily spending after bills and savings.'
  return `<section class="spend-strip">
    <span class="tile">${icon('Gauge',23)}</span>
    <div class="spend-title"><h2>${title}</h2><small>${detail}</small></div>
    ${active?`<strong class="${p.gap?'bad':'good'}">${masked?'••••':money(p.left)}</strong>
      <div class="spend-usage" ${masked?'hidden':''}><small>${shortfall(p)||`${money(p.spent)} of ${money(p.daily)} spent today`}</small>${meter(p.daily?percent(p.spent,p.daily):100,p.spent>p.daily||p.gap?'red':'')}</div>`:''}
    ${active||p.state==='range'?`<a href="#spend" class="btn tint">${active?'Check a purchase':'View plan'}${icon('ArrowUpRight',16)}</a>`:setupButton()}
  </section>`
}
function dial(p) {
  const ratio=p.daily?p.left/p.daily:0
  const ticks=Array.from({length:49},(_,i)=>{
    const angle=-120+i*5
    return `<path d="M80 9v${i%4===0?16:11}" stroke="${i<Math.round(ratio*49)?'currentColor':'var(--track)'}" transform="rotate(${angle} 80 80)"/>`
  }).join('')
  return `<div class="spend-dial" aria-hidden="true"><svg viewBox="0 0 160 123" stroke-width="3.2" stroke-linecap="round">${ticks}</svg>
    <div><b>${Math.floor(ratio*100)}%</b><span>left today</span></div></div>`
}
function dailyCard(p) {
  const warning=shortfall(p)
  return `<section class="card daily-plan">
    <div class="row"><h2>Today’s estimate</h2><span class="payday-tag">${icon('CalendarDays',15)}${daysLabel(p.days)} to payday</span></div>
    <div class="daily-main">
      <div><small>Left to spend today</small><strong id="spend-left">${money(p.left)}</strong>
        <span>${niceDate(p.day)} · Payday ${niceDate(p.payday,false)}</span></div>
      ${dial(p)}
    </div>
    ${warning?`<p class="plan-flag">${icon('TriangleAlert',17)}${warning}.</p>`:''}
    <div class="daily-facts">
      <div><small>Today’s share</small><b>${money(p.daily)}</b></div>
      <div><small>Spent today</small><b>${money(p.spent)}</b></div>
      <div><small>Until payday</small><b>${money(Math.max(0,p.available))}</b></div>
    </div>
    <p class="hint">Based on your entries. Future income is excluded. Paying a reserved bill through Reminders won’t use today’s share.</p>
  </section>`
}
export function purchaseResult(data,p,value,category) {
  if(value==='')return '<p class="sub">Enter a price to see the impact on your plan.</p>'
  try {
    const amount=paise(value)
    const r=checkPurchase(data,p,amount,category)
    const exceeded=r.limits.some(b=>b.remaining<0)
    const status=r.gap?'Shortfall after purchase':r.overToday?'Above today’s share':exceeded?'Over category budget':'Fits today’s plan'
    const detail=r.gap?`${money(r.gap)} short of covering bills and reserves.`:
      r.overToday?`${money(r.overToday)} over today’s share in total.`:`${money(r.left)} left today.`
    const later=r.tomorrow===null?'Payday is tomorrow.':`From tomorrow, ${money(r.tomorrow)}/day for ${daysLabel(p.days-1)} if you stop spending today.`
    return `<div class="purchase-status ${r.gap||r.overToday||exceeded?'warning':''}">
      <b>${icon(r.gap||r.overToday||exceeded?'TriangleAlert':'CircleCheck',17)}${status}</b>
      <p>${detail} ${later}</p>
      ${r.limits.map(b=>`<p class="purchase-limit">${cap(b.period)} ${h(category)} budget · ${money(Math.abs(b.remaining))} ${b.remaining<0?'over':'left'}</p>`).join('')}
      </div>`
  }catch(error){return `<p class="error">${h(error.message)}</p>`}
}
function purchaseCard(data,p,demo,bank) {
  const initial=demo?1500:''
  return `<section class="card purchase-card">
    ${head('Can I afford it?',icon('ShoppingBag',21),'Try a price without changing your transactions.')}
    <form id="purchase-check" class="stack">
      ${columns(field('Price (₹)','price',initial,'inputmode="decimal" min="0.01" step="0.01" max="999999999.99" placeholder="0.00" required','number'),pick('Category','category',categoryList(data,'expense'),'Shopping'))}
      <div class="price-chips">${[500,1500,3000,5000].map(n=>button('price',money(n*100),'','secondary',n)).join('')}</div>
      <div id="purchase-result" aria-live="polite">${purchaseResult(data,p,String(initial),'Shopping')}</div>
      ${bank?`<div class="row"><small>Preview only · Bank demo</small>${link('banks','Simulate a transaction')}</div>`:`<div class="row"><small>Review before saving</small><button type="submit" class="btn primary">${icon('Plus',16)}Log as expense</button></div>`}
    </form>
  </section>`
}
function mathCard(p) {
  return `<section class="card formula-card">${head('How it adds up',link('transactions','Transactions'))}
    ${line('Cash balance today',money(p.balance))}
    ${line('Unpaid bills through payday',money(-p.due))}
    ${line(p.protectGoals?'Protected goal balances':'Goal protection off',money(-p.goals))}
    ${line('Extra savings',money(-p.savings))}
    ${line('Cash buffer',money(-p.buffer))}
    <div class="plan-divider">${line(p.gap?'Funding gap':'Available until payday',money(p.available),p.gap?'bad':'good')}</div>
    <details><summary>How is today’s share calculated?</summary>
    <p>We add back today’s everyday expenses to the remaining amount, divide by ${daysLabel(p.days)} including today, and round down to the nearest paise. Then we subtract those expenses from today’s share.</p>
    <p class="formula">(${money(p.available)} + ${money(p.spent)}) ÷ ${p.days} → ${money(p.daily)}<br>${money(p.daily)} − ${money(p.spent)} → ${money(p.left)} left today</p>
    <p>Daily amounts stop at zero. Any shortfall appears separately. The plan ends on payday, when you can enter your next date.</p></details>
  </section>`
}
function reservesCard(p) {
  return `<section class="card reserves-card">${head('Bills to cover',link('bills','Manage bills'))}
    <p class="sub">Includes overdue bills and payments due by ${niceDate(p.payday)}.</p>
    <div class="reserve-list">${p.bills.map(b=>`<div class="row">
      <span class="tile">${icon('ReceiptText',18)}</span>
      <div><b>${h(b.name)}</b><small class="${b.due<p.day?'bad':''}">${b.due<p.day?'Overdue':'Due'} ${niceDate(b.due)}${b.count>1?` · ${b.count} × ${money(b.amount)}`:''}</small></div>
      <b>${money(b.total)}</b></div>`).join('')||'<p>No bill reminders due in this period.</p>'}</div>
    <div class="plan-divider">${line('Total reserved for bills',money(p.due))}</div>
    <p class="hint">Add EMIs and other commitments as bill reminders. Loans and category budgets aren’t deducted automatically.</p>
  </section>`
}
export function spendingPage(s) {
  const p=spendingPlan(s.data)
  if(p.state==='range')return `<section class="card">${empty('TriangleAlert','Check your bill records','The total is too large to calculate accurately. Review amounts and overdue dates.',link('bills','Review bills'))}</section>`
  if(p.state!=='active') {
    const expired=p.state==='expired'
    return `<section class="card plan-welcome">${empty('Gauge',expired?'Your plan ended on '+niceDate(p.payday):'What can you spend today?',expired?'Update your transactions, then choose your next payday. No income was added automatically.':'Choose a payday and the money you want to keep aside. Finsmart estimates what’s left for each day and lets you try a purchase first.',setupButton(expired?'Set next payday':'Set up plan'))}</section>`
  }
  return `<div class="plan-grid">${dailyCard(p)}${purchaseCard(s.data,p,s.demo,s.bank)}${mathCard(p)}${reservesCard(p)}</div>`
}
