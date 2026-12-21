import {today, currentMonth, shiftMonth, shiftDay, monthName, niceDate, byDate, summary, monthRows, history, sum, money, percent, budgetStats, loanQuote, filterRows, splitBalances, milestones, balanceAt} from './model.js'
import {button,ib,h,icon,link,head,empty,opts,metric,summaryCard,tag,meter,cap,tile,miniChart,cashChart,donutCard} from './ui.js'
import {calculator} from './tools.js'
import {spendingPage,spendingStrip} from './planner.js'
import {billsThrough} from './spending.js'
import {bankPage} from './bank-view.js'

export const menu=[
  ['Workspace',[
    ['overview','Overview','LayoutDashboard'],['banks','Bank accounts','Landmark'],['transactions','Transactions','ArrowLeftRight'],['budgets','Budgets','Wallet'],['insights','Insights','ChartPie']
  ]],
  ['Planning',[
    ['spend','Safe to spend','Gauge'],
    ['goals','Savings goals','Target'],['bills','Bills & reminders','CalendarClock'],['investments','Investments','ChartNoAxesCombined'],['loans','Loans','HandCoins']
  ]],
  ['Tools',[
    ['groups','Split expenses','Users'],['calculators','Calculators','Calculator'],['milestones','Milestones','Award']
  ]]
]
export const routes=Object.fromEntries([...menu.flatMap(([,entries])=>entries),['settings','Settings','Settings']].map(([key,label,glyph])=>[key,{label,glyph}]))
const logo=`<a href="#overview" class="logo"><img src="__MARK_URL__" alt="" width="36" height="36">Finsmart</a>`
const navItem=(route,active)=>`<a href="#${route}" class="nav-link" ${active===route?'aria-current="page"':''}>${icon(routes[route].glyph,20)}${routes[route].label}</a>`
const add=(collection,title='Add transaction',style='primary')=>button('new',title,'Plus',style,collection)
const actionLabels={transactions:'Add transaction',budgets:'Set budget',goals:'Add goal',bills:'Add bill',investments:'Add investment',loans:'Add loan',groups:'New group'}
const actions=(key,x)=>`<span class="actions">${ib('edit','Edit '+(x.name||x.category),'Pencil',key+':'+x.id)}${ib('remove','Delete '+(x.name||x.category),'Trash2',key+':'+x.id,'danger-ink')}</span>`
export const sortedBills=data=>[...data.bills].sort((a,b)=>a.due.localeCompare(b.due))
export function alerts(data) {
  return [
    ...billsThrough(data,shiftDay(today(),7)).map(b=>['bills','CalendarClock',b.name,`${money(b.total)}${b.count>1?' for '+b.count+' payments':''} · ${b.due<today()?'Overdue since':'Due'} ${niceDate(b.due)}`]),
    ...budgetStats(data,currentMonth()).filter(b=>b.used>=80).map(b=>['budgets','Wallet',b.category,`${b.used}% of ${b.period} limit · ${money(b.spent)} spent`]),
    ...data.goals.filter(g=>g.deadline&&g.deadline<=shiftDay(today(),7)&&g.current<g.target).map(g=>['goals','Target',g.name,`${money(g.target-g.current)} to go · Target ${niceDate(g.deadline)}`])
  ]
}
export function shell(s) {
  const {data,route,demo}=s
  const title=routes[route].label
  const monthPicker=['overview','transactions','budgets','insights'].includes(route)
  const action=s.bank&&['overview','insights','transactions'].includes(route)?'':actionLabels[route]||(['overview','insights'].includes(route)?actionLabels.transactions:'')
  const unread=alerts(data).length
  const name=data.name
  return `<aside class="sidebar" id="nav">
    <div class="brand">${logo}${ib('close-nav','Close navigation','X','','mobile-only')}</div>
    <nav aria-label="Main">${menu.map(([section,items])=>`<div class="group"><h2>${section}</h2>${items.map(([r])=>navItem(r,route)).join('')}</div>`).join('')}</nav>
    <div class="side-foot">
      ${s.bank?button('bank-exit','Exit bank demo','LogOut','start-btn'):demo?button('start','Start using Finsmart','ArrowUpRight','start-btn'):button('lock','Lock workspace','LockKeyhole','lock-btn')}
      ${navItem('settings',route)}
      <button type="button" class="profile" data-action="workspace"><span class="avatar">${demo?icon('UserRound',21):h(name[0].toUpperCase())}</span><span><b>${h(name)}</b><small>${demo?'Sample data':'On this browser'}</small></span>${icon('ChevronsUpDown',16)}</button>
    </div>
  </aside>
  <button class="scrim" aria-label="Dismiss navigation" data-action="close-nav" tabindex="-1"></button>
  <main id="main" tabindex="-1">
    <div class="main-inner">
    <div class="mobile-brand">${ib('nav','Open navigation','Menu','','',23)}${logo}${ib('workspace','Workspace menu','CircleUserRound','','',23)}</div>
    <header><div class="page-title"><h1>${h(title)}</h1>${s.bank?button('bank-exit','Bank demo · Exit','','demo-label bank-exit'):demo?'<button type="button" class="btn demo-label" data-action="start">Demo<span> · Get started</span></button>':''}</div>
      <div class="toolbar ${route==='banks'?'bank-tools':''}">
        ${monthPicker?`<button type="button" class="btn secondary calendar" data-action="month">${icon('CalendarDays',17)}<span>${route==='transactions'&&s.all?'All dates':monthName(s.month)}</span>${icon('ChevronDown',15)}</button>`:''}
        ${route==='insights'?ib('print','Print report or save as PDF','Printer','','outlined'):''}
        <button type="button" class="ib outlined bell" data-action="alerts" aria-label="Notifications, ${unread} alerts">${icon('Bell',19)}${unread?'<i></i>':''}</button>
        ${route==='spend'&&data.plan?button('plan','Edit plan','SlidersHorizontal','primary'):''}
        ${route==='banks'&&s.bank?button('bank-sync','Sync now','RefreshCw','secondary'):''}
        ${action?add(actionLabels[route]?route:'transactions',action):''}
      </div>
    </header>
    <div id="view">${page(s)}</div>
    </div>
  </main>`
}
export function lockedScreen() {
  return `<main class="locked"><section class="card lock-card"><div class="landscape">${logo}</div>
    <form id="unlock"><h1>Welcome back</h1><p>Unlock the personal workspace saved in this browser.</p>
    <label>Password<input type="password" required maxlength="256" name="password" autocomplete="current-password" autofocus></label>
    <p class="error" role="alert"></p>
    <button type="submit" class="btn primary">${icon('LockKeyholeOpen',17)}Unlock workspace</button>
    <div class="row">${button('help','Help & recovery','','text')}${button('demo','Explore demo','','text')}</div></form>
  </section></main>`
}
function stat(label,key,tone,months) {
  const last=months.at(-2)[key],n=months.at(-1)[key],pct=percent(n-last,last)
  const positive=(key==='income'?pct:-pct)>=0
  return `<section class="card stat">
    <div class="stat-heading"><span class="tile ${tone}">${icon(key==='income'?'ArrowDownLeft':'ArrowUpRight',19)}</span>${label}</div>
    <strong>${money(n)}</strong>
    <div class="compare">${last?`<span class="${positive?'good':'bad'}">${icon(pct>0?'TrendingUp':pct<0?'TrendingDown':'Minus',15)}${pct>0?'+':''}${pct}%</span> vs last month`:'No entries last month'}</div>
    ${miniChart(months.map(m=>m[key]),tone)}
  </section>`
}
function overview(s) {
  const {data,month,hidden}=s
  const months=history(data.transactions,month,12)
  const {net}=months.at(-1)
  const balance=balanceAt(data,month)
  const rows=monthRows(data.transactions,month).sort(byDate)
  const budgets=budgetStats(data,month).filter(b=>b.period==='monthly')
  return `<div class="stats">
    <section class="card balance landscape">
      <div class="balance-title">Total balance${ib('hide',hidden?'Show balance':'Hide balance',hidden?'EyeOff':'Eye','','',17)}<a class="bank-jump" href="#banks">${icon('Landmark',14)}${s.bank?'Accounts':'Connect bank'}</a></div>
      <strong>${hidden?'••••••':money(balance)}</strong>
      <div class="balance-change"><span>${icon(net>=0?'ArrowUpRight':'ArrowDownRight',15)}${hidden?'••••':(net>0?'+':'')+money(net)}</span>${month===currentMonth()?'this month':monthName(month,false)}</div>
    </section>
    ${stat('Income','income','green',months)}${stat('Expenses','expense','orange',months)}
  </div>
  ${month===currentMonth()?spendingStrip(s):''}
  ${s.backupDue?`<aside class="backup-note"><span class="tile">${icon('ShieldCheck',22)}</span><div><b>Keep a copy of your records</b><small>This browser holds your data. Save an encrypted backup before clearing it.</small></div>${button('backup','Download backup','Download','tint')}${ib('later','Dismiss until next unlock','X')}</aside>`:''}
  <div class="dashboard-grid">
    ${cashChart(data,month,s.chart)}${donutCard(rows.filter(t=>t.type==='expense'))}
    <section class="card recent">${head('Recent transactions',link('transactions','View all'))}
      ${rows.length?rows.slice(0,5).map(x=>transaction(x,null,s.bank)).join(''):s.bank?empty('ArrowLeftRight','No activity this month','Only simulated bank transactions appear here.',link('banks','Bank accounts')):empty('ArrowLeftRight','No transactions this month','Add a transaction or import a CSV file.',button('csv','Import CSV','FileUp'))}
    </section>
    <section class="card budget-list">${head('Monthly budgets',link('budgets','View all'))}
      ${budgets.length?budgets.slice(0,4).map(b=>budgetLine(b)).join(''):empty('Wallet','Set a monthly limit','Track your spending by category.',add('budgets','Set budget','secondary'))}
    </section>
  </div>`
}
function budgetLine(x) {
  return `<button type="button" class="budget-line" data-action="edit" data-id="budgets:${x.id}">
    <span class="row"><b>${h(x.category)}</b><span><b>${money(x.spent)}</b> / ${money(x.amount)}</span></span>
    ${meter(x.used,x.remaining<0?'red':x.used>=80?'warm':'')}</button>`
}
function transaction(x,selection=null,bank=null) {
  const inc=x.type==='income'
  return `<div class="transaction">
    ${selection&&!bank?`<input type="checkbox" class="select-row" aria-label="Select ${h(x.name)}" value="${x.id}" ${selection.has(x.id)?'checked':''}>`:''}
    <button type="button" class="tx-main" data-action="${bank?'bank-review':'edit'}" data-id="${bank?'':'transactions:'}${x.id}">
      ${tile(x.category,inc?'ArrowDownLeft':'ReceiptText',inc?'green':'neutral')}
      <span class="tx-name"><b>${h(x.name)}</b><small>${h(x.category)}<span class="inline-date"> · ${niceDate(x.date,!!selection)}</span></small></span>
      <span class="tx-date">${niceDate(x.date,!!selection)}</span>
      <strong class="${inc?'good':''}">${inc?'+':'−'}${money(x.amount)}</strong>
    </button>
    ${selection&&!bank?ib('more','Actions for '+x.name,'Ellipsis',x.id):''}
  </div>`
}
export const filtered=s=>filterRows(s.data.transactions,{...s.filters,month:s.all?'':s.month})
export function txList(s) {
  const rows=filtered(s),sel=s.selected,size=25
  const pages=Math.max(1,Math.ceil(rows.length/size))
  s.page=Math.min(s.page,pages-1)
  const page=rows.slice(s.page*size,(s.page+1)*size)
  const {net}=summary(rows)
  return `<div class="row list-head"><div class="row">${rows.length&&!s.bank?`<input type="checkbox" id="check-page" aria-label="Select this page" ${page.every(x=>sel.has(x.id))?'checked':''}>`:''}
    <b>${sel.size?sel.size+' selected':rows.length+' transaction'+(rows.length===1?'':'s')}</b></div>
    <div class="row">${sel.size?button('bulk','Delete','Trash2','text danger-ink'):`<span>Net <b>${money(net)}</b></span>`}</div></div>
    ${page.map(x=>transaction(x,sel,s.bank)).join('')||empty('Search','No matching transactions','Change the date range or adjust the filters.',button('reset-filter','Show all dates'))}
    ${pages>1?`<div class="row pager">${button('prev','Previous','ChevronLeft','secondary','',s.page?'':'disabled')}Page ${s.page+1} of ${pages}${button('next','Next','ChevronRight','secondary','',s.page+1<pages?'':'disabled')}</div>`:''}`
}
function transactions(s) {
  const f=s.filters
  const active=Object.keys(f).some(k=>k!=='q'&&f[k]&&f[k]!=='newest')
  return `<section class="card ledger${s.bank?' bank-ledger':''}">
    ${s.bank?`<p class="bank-note">Simulated bank entries · Choose a transaction to review its category. ${link('banks','Bank accounts')}</p>`:''}
    <div class="search-row"><label class="search">${icon('Search',18)}<input id="search" value="${h(f.q)}" aria-label="Search transactions" placeholder="Search transactions" type="search" maxlength="120"></label>
    ${button('filter',active?'Filters on':'Filters','SlidersHorizontal',active?'tint':'secondary')}
    ${s.bank?'':button('csv','Import','Upload')}${button('export','Export','Download')}</div>
    <div id="rows">${txList(s)}</div></section>`
}
function insights(s) {
  const {data,month}=s
  const rows=monthRows(data.transactions,month)
  const expenses=rows.filter(t=>t.type==='expense')
  const {income,expense,net,rate}=summary(rows)
  const series=history(data.transactions,month,s.chart)
  const prior=series.at(-2).expense
  const change=expense-prior
  const b=budgetStats(data,month).filter(x=>x.remaining<0 && x.period==='monthly')
  const largest=[...expenses].sort((a,b)=>b.amount-a.amount)[0]
  return `${summaryCard(metric('Income',money(income)),metric('Expenses',money(expense)),metric('Net savings',money(net),'',net<0?'bad':'good'),metric('Savings rate',rate===null?'—':rate+'%'))}
  <div class="dashboard-grid">${cashChart(data,month,s.chart)}${donutCard(expenses)}
  <section class="card">${head('Monthly comparison')}
    <div class="table-scroll"><table><thead><tr><th>Month</th><th>Income</th><th>Expenses</th><th>Net</th></tr></thead><tbody>
    ${series.reverse().map(m=>`<tr><td>${monthName(m.month,false)}</td><td>${money(m.income)}</td><td>${money(m.expense)}</td><td>${money(m.net)}</td></tr>`).join('')}</tbody></table></div>
  </section>
  <section class="card">${head('Month in review')}${rows.length?`<div class="observations">
    <p>${icon('ChartColumn')}${prior?(change?`You spent ${money(Math.abs(change))} ${change>0?'more':'less'} than in ${monthName(shiftMonth(month,-1))}.`:`Spending was unchanged from ${monthName(shiftMonth(month,-1))}.`):'No expenses were recorded in the previous month.'}</p>
    ${largest?`<p>${icon('ReceiptText')}<span>Your largest expense was <strong>${h(largest.name)}</strong> at ${money(largest.amount)}, ${percent(largest.amount,expense)}% of spending.</span></p>`:''}
    <p>${icon('Wallet')}<span>${b.length?`${b.length} monthly budget${b.length===1?' is':'s are'} over the limit by ${money(-sum(b,'remaining'))} in total.`:data.budgets.some(x=>x.period==='monthly')?'All monthly budgets are within their limits.':'Set monthly budgets to see how your spending compares.'}</span></p>
    ${link('budgets','Review budgets')}</div>`:empty('Lightbulb','No activity this month')}
  </section></div>`
}
const detail=(key,x,title,sub,symbol,content,extra='')=>`<article class="card detail">
  <div class="row"><div class="name-block">${tile(x.category||x.type,symbol)}<div><h2>${h(title)}</h2><p class="sub">${h(sub)}</p></div></div>${actions(key,x)}</div>
  ${content}${extra?`<div class="detail-foot">${extra}</div>`:''}</article>`
const pair=(label,value,cls='')=>`<div class="row pair"><span>${h(label)}</span><b class="${cls}">${h(value)}</b></div>`
const grid=(items,none)=>items.length?`<div class="cards">${items.join('')}</div>`:`<section class="card">${none}</section>`
function budgets(s) {
  const all=budgetStats(s.data,s.month)
  const monthly=all.filter(b=>b.period==='monthly')
  const limit=sum(monthly),spent=sum(monthly,'spent')
  return `${summaryCard(metric('Monthly limits',money(limit)),metric('Spent in these categories',money(spent)),metric('Remaining',money(limit-spent),'',limit<spent?'bad':'good'))}
  <p class="caption">Limits repeat each period. Weekly budgets run Monday to Sunday and are shown separately from monthly totals.</p>
  ${grid(all.map(b=>detail('budgets',b,b.category,b.period==='monthly'?monthName(s.month):`${niceDate(b.start,false)} – ${niceDate(b.end)}`,'Wallet',
    pair('Spent',money(b.spent)+' / '+money(b.amount))+meter(b.used,b.remaining<0?'red':b.used>=80?'warm':'')+
    pair(`${b.used}% used`,money(Math.abs(b.remaining))+(b.remaining<0?' over':' left'),b.remaining<0?'bad':'good'),
    button('category','See transactions','ArrowUpRight','text',b.id))),empty('Wallet','No budgets yet','Choose a category and how much you plan to spend.',add('budgets','Set budget')))}`
}
function goals(s) {
  const items=s.data.goals
  return summaryCard(metric('Total saved',money(sum(items,'current'))),metric('Combined target',money(sum(items,'target'))),metric('Goals reached',items.filter(x=>x.current>=x.target).length+' of '+items.length))+
    `<p class="caption">Contributions track money you have set aside. They leave your cash balance unchanged.</p>`+
    grid(items.map(g=>{
      const rest=g.target-g.current,used=percent(g.current,g.target)
      const months=g.deadline?(+g.deadline.slice(0,4)-+today().slice(0,4))*12+(+g.deadline.slice(5,7)-+today().slice(5,7))+1:0
      return detail('goals',g,g.name,g.deadline?'Target '+niceDate(g.deadline):g.category,'Target',
        pair(`${used}% saved`,money(g.current)+' / '+money(g.target))+meter(used)+
        pair(rest<=0?'Goal reached':money(rest)+' left',rest<=0?'100%':g.deadline&&g.deadline<today()?'Past target date':months>0?money(Math.ceil(rest/months))+' / month':'',rest<=0?'good':''),
        rest>0?button('contribute','Add savings','Plus','tint',g.id):tag('Completed','green'))
    }),empty('Target','What are you saving for?','Give your goal a target and track each contribution.',add('goals','Add goal')))
}
function bills(s) {
  const bills=sortedBills(s.data)
  const soon=billsThrough(s.data,shiftDay(today(),7))
  const overdue=billsThrough(s.data,shiftDay(today(),-1))
  const total=sum(soon,'total')
  const counts=new Map(soon.map(b=>[b.id,b.count]))
  return summaryCard(metric('Due within 7 days',Number.isSafeInteger(total)?money(total):'Check dates','Includes overdue bills'),metric('Overdue payments',sum(overdue,'count')),metric('Active reminders',bills.length))+
    `<p class="caption">${s.bank?'These sample reminders reserve cash in your plan. In the bank demo, only bank transactions change the balance.':'Reminders appear here and in notifications. Mark a bill paid after paying it elsewhere to record the expense.'}</p>`+
    grid(bills.map(b=>{
      const n=counts.get(b.id)||0
      return detail('bills',b,b.name,cap(b.frequency)+' · '+b.category,'CalendarClock',
        pair(n>1?'Per payment':'Amount due',money(b.amount))+
        (n>1?pair(n+' payments through '+niceDate(shiftDay(today(),7),false),money(b.amount*n)):'')+
        pair(b.due<today()?'Overdue':'Next due',niceDate(b.due),b.due<=today()?'bad':''),
        s.bank?'':button('pay',n>1?'Mark one paid':'Mark paid','Check','tint',b.id))
    }),empty('CalendarClock','No upcoming bills','Add a one-time or recurring bill.',add('bills','Add bill')))
}
function investments(s) {
  const items=s.data.investments
  const cost=sum(items),value=sum(items,'value')
  return summaryCard(metric('Invested',money(cost)),metric('Current value',money(value)),metric('Gain / loss',money(value-cost),percent(value-cost,cost)+'% return',value<cost?'bad':'good'))+
    `<p class="caption">Values are entered manually. Edit a holding to update its valuation.</p>`+
    grid([...items.map(x=>detail('investments',x,x.name,x.type+' · '+niceDate(x.date),'ChartNoAxesCombined',
      pair('Invested',money(x.amount))+pair('Current value',money(x.value))+pair('Gain / loss',`${money(x.value-x.amount)} (${percent(x.value-x.amount,x.amount)}%)`,x.value<x.amount?'bad':'good'))),
      ...(items.length?[donutCard(items,{title:'Asset allocation',key:'type',value:'value',totalLabel:'Portfolio',action:''})]:[])],empty('ChartNoAxesCombined','No holdings yet','Add your first holding and its current value.',add('investments','Add investment')))
}
function loans(s) {
  const items=s.data.loans.map(x=>({...x,...loanQuote(x.amount,x.rate,x.months)}))
  return summaryCard(metric('Scheduled amount left',money(sum(items,'total')-sum(items,'paid'))),metric('Total paid',money(sum(items,'paid'))),metric('Monthly instalments',money(items.reduce((n,x)=>n+Math.min(x.emi,x.total-x.paid),0))))+
    `<p class="caption">Estimates include scheduled interest at a fixed rate. Payments update this tracker only. Record cash outflows separately in Transactions.</p>`+
    grid(items.map(x=>detail('loans',x,x.name,`${x.type} · ${x.rate}% · ${x.months} months`,'Landmark',
      pair('Monthly EMI',money(x.emi))+pair('Paid incl. interest',money(x.paid)+' / '+money(x.total))+meter(percent(x.paid,x.total))+pair('Scheduled amount left',money(x.total-x.paid)),
      (x.paid<x.total?button('repay','Log payment','Plus','tint',x.id):tag('Paid in full','green'))+button('schedule','Schedule','','text',x.id))),
    empty('Landmark','No loans to track','Add a fixed-rate loan to estimate payments.',add('loans','Add loan')))
}
function groups(s) {
  const {groups,splits}=s.data
  return `<p class="caption">Keep a local record of shared expenses. Costs are split equally. A positive balance means the person is owed money. No invitations or payments are sent.</p>`+
    grid(groups.map(g=>{
      const items=splits.filter(x=>x.group===g.id).sort(byDate)
      const spent=sum(items)
      return detail('groups',g,g.name,g.members.length+' people','Users',
        pair('Total expenses',money(spent)+(g.amount?' / '+money(g.amount):''),g.amount&&spent>g.amount?'bad':'')+(g.amount?meter(percent(spent,g.amount)):'')+
        splitBalances(g,items).map(x=>pair(x.name,(x.balance>0?'+':'')+money(x.balance),x.balance<0?'bad':'good')).join('')+
        (items.length?`<div class="splits">${items.map(x=>`<div class="row split"><div><b>${h(x.name)} · ${money(x.amount)}</b><small>${h(x.payer)} paid · ${niceDate(x.date)}</small></div>${button('settle',x.settled?'Reopen':'Settle','','text',x.id)}${ib('remove','Delete '+x.name,'Trash2','splits:'+x.id)}</div>`).join('')}</div>`:''),
        button('split','Split expense','Plus','tint',g.id))
    }),empty('Users','Start a group','Add names to split shared expenses on this device.',add('groups','New group')))
}
function achievements(s) {
  const list=milestones(s.data)
  return `<p class="caption">${list.filter(x=>x[2]).length} of ${list.length} milestones earned from your current records. These badges have no cash value.</p><div class="cards">${list.map(([title,desc,ok,symbol])=>`<article class="card row achievement">${tile('',symbol,ok?'amber':'neutral')}<div><h2>${title}</h2><p class="sub">${desc}</p></div>${tag(ok?'Earned':'Locked',ok?'green':'')}</article>`).join('')}</div>`
}
function settings(s) {
  const item=(title,text,action)=>`<div class="row setting"><div><h3>${title}</h3><p>${text}</p></div>${action}</div>`
  if(s.bank)return `<section class="card settings">${head('Bank demo')}
    ${item('Simulated accounts','This demo uses fictional data. It cannot read real accounts or access your personal ledger.',link('banks','Manage accounts'))}
    ${item('Appearance','Choose a light or dark background.',button('theme',s.dark?'Use light mode':'Use dark mode',s.dark?'Sun':'Moon'))}
    ${item('Leave the demo','Remove sample accounts and simulated activity from this tab.',button('bank-exit','Exit bank demo','LogOut'))}</section>`
  return `<section class="card settings">${head('Workspace')}
    ${s.demo?item('Demo workspace','Sample entries and edits disappear when you refresh. Switch to your personal workspace to save your own data.',button('start','Get started','ArrowUpRight','primary')):item(h(s.data.name),'Stored in this browser only. Locks automatically after 10 minutes of inactivity.',button('rename','Rename','Pencil'))}
    ${s.demo?'':item('Opening balance · '+money(s.data.opening),'The amount you had before the first transaction in this ledger.',button('opening','Edit balance','Wallet'))}
    ${item('Appearance','Choose a light or dark background.',button('theme',s.dark?'Use light mode':'Use dark mode',s.dark?'Sun':'Moon'))}
    ${item('How Finsmart works','Storage, calculations, privacy and recovery.',button('help','Open guide','CircleHelp'))}
  </section>
  <section class="card settings">${head('Data & backups')}
    ${s.demo?'':item('Encrypted backup',h(s.backupNote)+' Keep the file outside this browser and remember the password used to create it.',button('backup','Download backup','Download'))}
    ${item('Restore a backup','Restore an encrypted workspace or import an original Finsmart JSON export.',button('restore','Restore','FolderOpen'))}
    ${item('Transaction CSV','CSV files are unencrypted. Keep exported files private.',button('csv','Import','Upload')+button('all-csv','Export','Download'))}
    ${s.demo?'':item('Change password','Previously downloaded backups keep their original passwords.',button('change','Change password','KeyRound'))}
    ${s.demo?item('Reset demo','Return to the original sample entries.',button('reset-demo','Reset demo','RotateCcw')):item('Delete workspace','Permanently remove this workspace from this browser.',button('erase','Delete workspace','Trash2','danger-outline'))}
  </section>`
}
function page(s) {
  return ({overview,banks:bankPage,transactions,budgets,spend:spendingPage,insights,bills,goals,investments,loans,groups,calculators:calculator,milestones:achievements,settings})[s.route](s)
}
