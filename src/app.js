import {today,currentMonth,asDate,monthName,niceDate,blank,summary,monthRows,money,percent,paise,sum,categories,budgetStats,loanQuote,loanSchedule,payBill,ensure,openingBalance,collectionNames,isDate,shiftDay} from './model.js'
import {STORAGE_KEY,readVault,writeVault,session,unseal,seal} from './vault.js'
import {validate,fromOriginal,asCsv,readCsv,paymentDraft} from './records.js'
import {demoData} from './demo.js'
import {shell,lockedScreen,routes,alerts,txList,filtered} from './views.js'
import {h,icon,button,ib,cap,meter,link,opts,empty} from './ui.js'
import {answer} from './tools.js'
import {spendingPlan} from './spending.js'
import {planForm,readPlan,purchaseResult} from './planner.js'
import {entryForm,entry,filtersForm,catPick,names,field,nameField,amountField,passwordField,newPassword,openingField} from './forms.js'
import {banks,scenarios} from './bank-demo.js'
import {bankConsent,postingReview} from './bank-view.js'
import {rememberBanks,rememberedBanks,syncDemo} from './bank-client.js'

const $=selector=>document.querySelector(selector)
const root=$('#app'),dialog=$('#modal'),toast=$('#message')
const themeKey='finsmart.v2.theme'
const backupKey='finsmart.v2.backup-request'
const TIMEOUT=10*60*1000
let dark=false
try {dark=localStorage.getItem(themeKey)==='dark'} catch {}
let s,raw=null,access=null,submitModal=null,busy=false,toastTimer,lastActive=Date.now(),lockPending=false
let priorDemo=null

function notify(message,error=false) {
  clearTimeout(toastTimer)
  toast.textContent=message
  toast.className=error?'visible failure':'visible'
  toastTimer=setTimeout(()=>toast.className='',4200)
}
function showError(err) {
  const message=err.message||'Could not complete this action. Please try again.'
  const region=dialog.open?$('#modal .error'):$('#unlock .error')
  if(region) {
    region.textContent=message
    region.scrollIntoView({block:'nearest'})
  } else notify(message,true)
}
function hideModal() {
  if(dialog.open) dialog.close()
  dialog.replaceChildren()
  submitModal=null
}
function modal(title,body,confirm='',handler=null,danger=false,extra='') {
  submitModal=handler
  dialog.innerHTML=`<div class="row modal-title"><h2 id="modal-label">${h(title)}</h2>${ib('close','Close dialog','X')}</div>
    <form id="modal-form" class="stack">${body}<p class="error" role="alert"></p>
    ${confirm?`<div class="form-actions">${extra}${button('close','Cancel','','secondary')}<button type="submit" class="btn ${danger?'danger':'primary'}">${h(confirm)}</button></div>`:''}</form>`
  if(!dialog.open) dialog.showModal()
  dialog.scrollTop=0
  const focus=dialog.querySelector('[autofocus],input:not([type=radio]):not([type=checkbox]),select')
  if(focus&&matchMedia('(min-width: 740px)').matches) focus.focus({preventScroll:true})
  else dialog.querySelector('button').focus({preventScroll:true})
}
function confirmation(title,note,action,fn,danger=false) {
  modal(title,`<p>${h(note)}</p>`,action,fn,danger)
}
function download(value,name,type='application/json') {
  const url=URL.createObjectURL(new Blob([value],{type}))
  const a=document.createElement('a')
  a.href=url; a.download=name
  document.body.append(a); a.click(); a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function freshState(data,demo) {
  return {data,demo,dark,route:routeName(),month:currentMonth(),chart:6,all:false,filters:{},selected:new Set(),page:0,tool:'emi',hidden:false,remindLater:false}
}
// Browser downloads can be cancelled. Track only when the user requested one.
function backupStatus() {
  if(s.demo)return
  const {salt,iv}=JSON.parse(raw)
  let saved
  try{saved=JSON.parse(localStorage.getItem(backupKey))}catch{}
  const day=saved?.salt===salt&&isDate(saved.day)?saved.day:null
  const changed=!day||saved.iv!==iv
  const hasRecords=s.data.opening!==0||collectionNames.some(k=>s.data[k].length)
  s.backupDue=hasRecords&&changed&&!s.remindLater&&(!day||day<=shiftDay(today(),-7))
  s.backupNote=day?`Last download requested ${niceDate(day)}. ${changed?'Records have changed since then.':'Check that the file was saved.'}`:'No backup requested for this workspace yet.'
}
function routeName() {
  const r=location.hash.slice(1)
  return Object.hasOwn(routes,r)?r:'overview'
}
function render() {
  if(s)backupStatus()
  if(s){
    const day=today(),previous=s.viewDay?.slice(0,7)
    if(previous&&previous!==day.slice(0,7)&&s.month===previous){
      s.month=day.slice(0,7)
      if(!s.all){s.page=0;s.selected.clear()}
    }
    s.viewDay=day
  }
  document.documentElement.dataset.theme=dark?'dark':'light'
  root.classList.remove('nav-open')
  root.innerHTML=s?shell(s):lockedScreen()
  document.title=(s?routes[s.route].label:'Unlock')+' · Finsmart'
}
function navigate(route,preserve=false) {
  hideModal()
  if(!preserve) resetFilters()
  s.route=route
  if(routeName()!==route) location.hash=route
  render()
  window.scrollTo(0,0)
  $('#main').focus({preventScroll:true})
}
function resetFilters() {
  s.page=0; s.selected.clear(); s.filters={};s.all=false
}
function finish(message) {
  hideModal()
  render()
  if(message) notify(message)
}
function enter(data,newAccess=null,newRaw=null) {
  lastActive=Date.now()
  access=newAccess; raw=newRaw
  s=freshState(data,!access)
  hideModal()
  render()
}
function lock(message='') {
  if(busy){lockPending=true;return}
  access=null; raw=null; s=null
  $('#print').replaceChildren()
  lockPending=false
  hideModal(); toast.className=''; toast.textContent=''
  render()
  if(message) notify(message)
}
function startDemo() {enter(validate(demoData()))}
function boot() {
  try {
    if(readVault()!==null) lock()
    else startDemo()
  } catch(error) { startDemo();notify(error.message,true) }
}
// Only simulation state can enter this path. Drop access to any personal vault.
async function loadBanks(links,selected,message='',resume=false) {
  const before=s?.bank
  const result=await syncDemo(links,before?s.data:null)
  if(!before){
    if(s?.demo)priorDemo=s
    access=null
    raw=null
    $('#print').replaceChildren()
    s=freshState(result.data,true)
  }
  s.data=result.data
  s.bank={...result.bank,selected:links.some(x=>x.id===selected)?selected:links[0].id}
  const saved=rememberBanks(links)
  if(!before&&!resume)navigate('banks')
  else finish()
  if(!saved)notify('This tab can’t remember simulated activity. Reloading will reset it.',true)
  else if(message)notify(message)
}
function exitBank() {
  rememberBanks([])
  hideModal()
  $('#print').replaceChildren()
  const previous=priorDemo
  priorDemo=null
  s=null
  if(location.hash!=='#overview')location.hash='overview'
  if(previous){s=previous;s.dark=dark;navigate('overview')}
  else boot()
  notify('Bank demo closed. Sample accounts removed.')
}
function connectBank(id) {
  const bank=banks.find(x=>x.id===id)
  const links=s.bank?.links||[]
  ensure(bank&&!links.some(x=>x.id===id),'Choose a different demo account.')
  modal('Connect demo account',bankConsent(id,!s.demo),'Connect & sync',()=>
    loadBanks([...links,{id,linkedOn:today(),events:[]}],id,bank.name+' connected · Sample transactions synced'))
}
function disconnectBank(id) {
  const b=banks.find(x=>x.id===id)
  const keep=s.bank.links.filter(x=>x.id!==id)
  confirmation('Disconnect '+b.name+'?','This removes the simulated balance and activity for •• '+b.last4+'. '+
    (keep.length?'Your plan will update for the remaining account.':'This is the last account, so you’ll leave the bank demo.'),
    'Disconnect',()=>keep.length?loadBanks(keep,keep[0].id,b.name+' disconnected'):exitBank(),true)
}
function reviewPosting(id) {
  ensure(s.bank,'Open the bank demo first.')
  const tx=s.data.transactions.find(x=>x.id===id)
  modal(tx.name,postingReview(tx),'Save category',v=>commit(data=>{
    data.transactions.find(x=>x.id===id).category=v.category
  },'Category updated'))
}
async function refreshBanks(kind) {
  const {links,selected}=s.bank
  const next=structuredClone(links)
  const sample=scenarios.find(x=>x.id===kind)
  if(sample){
    const sequence=1+Math.max(0,...links.flatMap(x=>x.events.map(e=>e.sequence)))
    next.find(x=>x.id===selected).events.push({kind,day:today(),sequence})
  }
  const sync=$('[data-action="bank-sync"]')
  busy=true
  if(sync){sync.setAttribute('aria-busy','true');sync.textContent='Syncing…'}
  try {
    await loadBanks(next,selected,sample?'Simulated '+sample.label.toLowerCase()+' · '+money(sample.amount)+' · Balance updated':'All demo accounts up to date')
    const target=sample?'[data-action="bank-post"][data-id="'+sample.id+'"]':'[data-action="bank-sync"]'
    $(target)?.focus({preventScroll:true})
  } catch(error) {
    render()
    showError(error)
  } finally {
    busy=false
    if(s&&s.route!==routeName())navigate(routeName())
  }
}
async function resumeBankDemo(links) {
  busy=true
  root.innerHTML='<main class="locked"><p role="status">Syncing sample accounts…</p></main>'
  try {await loadBanks(links,links[0].id,'',true)}
  catch{
    rememberBanks([])
    busy=false
    boot()
    notify('Bank demo could not resume. Reconnect a sample account to try again.',true)
  } finally {busy=false}
}
// Commit only after validation and storage both succeed. The rendered state stays intact on failure.
async function commit(fn,message,after) {
  const copy=structuredClone(s.data)
  fn(copy)
  const data=validate(copy)
  if(!s.demo) {
    const next=await seal(data,access)
    await writeVault(raw,next)
    raw=next
  }
  s.data=data;s.selected.clear()
  if(after) after()
  finish(message+(s.demo?' · Demo only':''))
}
function checkPassword(v) {
  ensure(v.password.trim().length>=12,'Use at least 12 characters, excluding outer spaces.')
  ensure(v.password===v.confirm,'Passwords do not match.')
}
function createWorkspace(initial=null) {
  if(readVault()!==null) { lock();return }
  modal('Create your workspace',`<p>Your records stay in this browser, encrypted with your password. There’s no cloud sync or password reset. Save a backup in Settings before clearing your browser data.</p>
    ${nameField('Your name','', 'name',40)}${openingField()}${newPassword()}
    <p class="hint">${initial?'Your original Finsmart records will be imported.':'Start with a clean ledger. Demo entries will be left behind.'}</p>`,
    'Create workspace',async v=>{
      checkPassword(v)
      const data=initial||blank()
      data.name=v.name.trim()
      data.opening=openingBalance(v.opening)
      const key=await session(v.password),encrypted=await seal(data,key)
      await writeVault(null,encrypted)
      enter(data,key,encrypted);navigate('overview')
      notify('Workspace created. Download backups regularly in Settings.')
    })
}
function start() {
  if(readVault()!==null) {lock();return}
  modal('Start using Finsmart',`<p>Create a personal workspace for this browser or bring your existing data. Demo entries are temporary.</p>
    ${button('create','Create personal workspace','Plus','primary')}
    ${button('restore','Restore or import records','FolderOpen')}
    ${button('help','How does local storage work?','','text')}`)
}
function workspace() {
  if(s.bank){
    modal('Bank demo','<p>This simulation uses fictional balances and transactions. Exit to remove its sample accounts from this tab.</p>'+
      link('banks','Manage demo accounts')+button('bank-exit','Exit bank demo','LogOut','primary')+button('settings','Settings','Settings'))
    return
  }
  modal('Workspace',`<div class="message-box"><b>${h(s.data.name)}</b><p>${s.demo?'You are exploring fictional data. Changes reset when you refresh.':'Your personal ledger is saved in this browser.'}</p></div>
    ${s.demo?button('start','Open personal workspace','ArrowUpRight','primary'):button('lock','Lock workspace','LockKeyhole','primary')}
    ${button('settings','Settings & data','Settings')}${button('help','Help & privacy','CircleHelp')}`)
}
function guide() {
  modal('Finsmart guide',`<div class="guide">
    <h3>Getting started</h3><p>Choose “Start using Finsmart” to set a password. Set the opening balance to what you had before your first entry. You can edit it in Settings. All amounts are in Indian rupees.</p>
    <h3>What the figures mean</h3><p>Total balance is your opening amount plus income minus expenses up to the selected month. Income and expenses cover just that month. Changes compare recorded totals to the entire preceding month. Click a cash flow bar to switch months.</p>
    <p>Goals, loans, investments and shared expenses are separate trackers. They never change your balance directly. Marking a bill paid creates an expense dated today. Deleting that transaction won’t reopen the bill.</p>
    <h3>Safe to spend</h3><p>Set a payday, a cash buffer and any extra savings. Add all upcoming payments as bills. Mark them paid from Bills & reminders to avoid counting them again as everyday spending. Try a purchase to see what would remain. This estimate depends on complete records and does not check your bank balance.</p>
    <h3>Bank demo</h3><p>Choose Bank accounts to try two fictional banks. Simulated balances and payments stay separate from your records. No credentials or real bank access are involved.</p>
    <h3>Privacy and security</h3><p>Your personal records are encrypted in this browser. There are no live bank connections, analytics trackers, cloud accounts or SMS permissions. A hosting provider may log visits. Use a trusted device and lock the app when you leave. It locks after 10 minutes of inactivity.</p>
    <h3>Backup and recovery</h3><p>One personal workspace is available per browser profile and site. Save encrypted backups from Settings. Clearing browser data, private browsing, or moving the app can make records unavailable. CSV and printouts are unencrypted. A lost password cannot be recovered.</p>
    <h3>Using the original version</h3><p>Export JSON from Advanced Tools, then choose Restore. Old browser entries, including any unprotected login data, are separate. Remove them in the old site’s browser settings after verifying your backup.</p>
    <p>Finsmart is a record-keeping tool. Estimates are illustrative. It never transfers money.</p></div>
    ${!s?button('raw-backup','Download locked backup','Download')+button('reset-locked','Reset local workspace','','danger-outline'):''}`)
}
function destructive(locked=false) {
  const expected=locked?readVault():raw
  modal('Delete local workspace',`<p>This permanently removes all personal Finsmart records saved in this browser. Other sites and downloaded backups are unaffected.</p>
    ${button(locked?'raw-backup':'backup','Download backup first','Download')}
    ${locked?'':passwordField('Current password')}${field('Type DELETE to confirm','phrase','','autocomplete="off" required')}`,'Delete permanently',async v=>{
      ensure(v.phrase==='DELETE','Type DELETE exactly to confirm.')
      if(!locked) await unseal(expected,v.password)
      await writeVault(expected,null)
      try{localStorage.removeItem(backupKey)}catch{}
      startDemo();navigate('overview');notify('Local workspace deleted.')
    },true)
}
function changePassword() {
  modal('Change password',passwordField('Current password','current')+newPassword(), 'Change password', async v=>{
    checkPassword(v)
    await unseal(raw,v.current)
    const nextKey=await session(v.password),next=await seal(s.data,nextKey)
    await writeVault(raw,next)
    raw=next; access=nextKey;finish('Password changed. Save a new backup.')
  })
}
function backup(locked=false) {
  const payload=locked?readVault():raw
  ensure(payload,'No personal workspace to download.')
  download(payload,`Finsmart-backup-${today()}.json`)
  if(!locked) {
    const {salt,iv}=JSON.parse(payload)
    try{localStorage.setItem(backupKey,JSON.stringify({salt,iv,day:today()}))}catch{}
    s.remindLater=true
    if(!dialog.open) {
      render()
      notify('Download requested. Check that your backup was saved.')
    }
  }
}
async function fileText(file) {
  ensure(file.size>0&&file.size<=8*1024*1024,'Choose a non-empty file up to 8 MB.')
  return (await file.text()).replace(/^\uFEFF/,'')
}
function restore() {
  ensure(!s.demo||readVault()===null,'Unlock your existing workspace first to restore a backup.')
  modal('Restore records',`<p>Select an encrypted Finsmart backup or a JSON export from the original Advanced Tools. You can review the record counts before replacing anything.</p>
    <label>JSON file<input type="file" name="file" accept=".json,application/json" required></label>
    ${field('Backup password (encrypted files only)','password','','maxlength="256" autocomplete="off"','password')}`,'Preview',async v=>{
    const text=await fileText(v.file)
    let doc
    try {doc=JSON.parse(text)} catch {throw new Error('Invalid JSON. Select a Finsmart backup.')}
    const encrypted=doc?.format==='finsmart-v2'
    const content=encrypted?await unseal(text,v.password):{data:fromOriginal(doc,s.demo?'Personal':s.data.name)}
    const d=content.data
    const counts=Object.keys(names).map(k=>`${d[k].length} ${k}`).join(' · ')
    modal('Review import',`<p>${h(d.name)} · ${h(counts)}</p>
      ${!encrypted?'<p class="hint">Original exports include transactions, budgets, goals, investments and loans only. Review old totals after importing.</p>':''}
      ${s.demo?`<p>${encrypted?'The backup password will unlock this workspace.':'Choose a password on the next screen.'}</p>`:`<p>This replaces every current record. Your current password will remain in use.</p>${button('backup','Download current backup','Download')}${passwordField('Current workspace password','current')}`}`,
      s.demo?(encrypted?'Restore workspace':'Continue'):'Replace current records',async fields=>{
        if(s.demo&&!encrypted){createWorkspace(d);return}
        if(!s.demo) await unseal(raw,fields.current)
        const key=s.demo?content.access:access, next=await seal(d,key)
        await writeVault(s.demo?null:raw,next)
        enter(d,key,next); navigate('overview'); notify('Workspace restored.')
      },!s.demo)
  })
}
function paymentText() {
  modal('Read a payment excerpt',`<p>Paste only the amount and direction from a completed payment. Remove names, balances, account numbers, reference numbers and codes. Finsmart has no access to your messages.</p>
    ${field('Payment excerpt','excerpt','','required maxlength="200" autocomplete="off" spellcheck="false" placeholder="Paid ₹275.50 via UPI"')}
    <p class="hint">Only the amount and transaction type will be copied to a new draft. Check the date and add a description before saving.</p>`,'Review draft',v=>{
      const draft=paymentDraft(v.excerpt)
      editor('transactions','',false,null,{...draft,date:today(),category:'Other'})
    })
}
function importCSV() {
  modal('Import transactions',`${button('payment-text','Paste a payment excerpt','MessageSquareText','tint')}
    <h3>Import a CSV file</h3><p>Use a UTF-8 CSV with dates in YYYY-MM-DD format, type “income” or “expense” and positive amounts in rupees.</p>
    ${button('template','Download CSV template','FileDown')}
    <label>CSV file<input type="file" name="file" required accept=".csv,text/csv"></label>
    ${s.demo?'<p class="hint">Demo imports disappear after refresh. Start a personal workspace to keep your transactions.</p>':''}`,'Review entries',async v=>{
      const {items,skipped}=readCsv(await fileText(v.file),s.data.transactions)
      ensure(items.length,`No new entries. ${skipped} exact matches skipped.`)
      const {income,expense}=summary(items)
      modal('Review transactions',`<p>${items.length} new entries · ${skipped} exact matches skipped</p><div class="message-box">Income ${money(income)} · Expenses ${money(expense)}</div>
        <div class="preview">${items.slice(0,50).map(x=>`<div class="row"><span>${h(x.name)}<small>${niceDate(x.date)}</small></span><b>${x.type==='income'?'+':'−'}${money(x.amount)}</b></div>`).join('')}</div>
        ${items.length>50?'<p>Showing the first 50 entries.</p>':''}`,'Import entries',()=>commit(data=>{data.transactions.unshift(...items)},'Transactions imported',()=>{resetFilters();s.all=true;s.route='transactions';location.hash='transactions'}))
    })
}
function exportOptions(all=false) {
  const rows=all?s.data.transactions:filtered(s).filter(t=>!s.selected.size||s.selected.has(t.id))
  ensure(rows.length,'No transactions to export.')
  modal('Export transactions',`<p>${rows.length} ${s.selected.size&&!all?'selected ':''}entries. CSV and PDF exports contain unencrypted financial information. Keep the files private.</p>
    ${button('download-csv','Download CSV','FileDown','primary',all?'all':'')}
    ${button('print-rows','Print or save as PDF','Printer','secondary',all?'all':'')}`)
}
function exportRows(action,all) {
  const rows=all?s.data.transactions:filtered(s).filter(t=>!s.selected.size||s.selected.has(t.id))
  hideModal()
  if(action==='download-csv') download(asCsv(rows),`Finsmart-transactions-${today()}.csv`,'text/csv;charset=utf-8')
  else {
    $('#print').innerHTML=`<h1>Finsmart · Transactions</h1><p>${rows.length} entries · ${niceDate(today())} · Net ${money(summary(rows).net)}</p><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Amount</th></tr></thead><tbody>${rows.map(t=>`<tr><td>${niceDate(t.date)}</td><td>${h(t.name)}<small>${h(t.note)}</small></td><td>${h(t.category)}</td><td>${t.type==='income'?'+':'−'}${money(t.amount)}</td></tr>`).join('')}</tbody></table>`
    window.print()
  }
}
function editor(key,id='',copy=false,group=null,draft=null) {
  const row=s.data[key].find(x=>x.id===id)
  const editing=row&&!copy
  const title=(editing?'Edit ':copy?'Duplicate ':key==='budgets'?'Set ':'Add ')+names[key]
  modal(title,entryForm(s,key,draft||row,group)+(s.demo?'<p class="hint">Demo mode · Changes reset on refresh.</p>':''),editing?'Save changes':copy?'Create copy':title,v=>{
    const x=entry(key,v,editing?row:undefined,group)
    return commit(data=>{
      if(editing) data[key][data[key].findIndex(item=>item.id===id)]=x
      else data[key].unshift(x)
    },cap(names[key])+(editing?' updated':' added'),()=>{
      if(key==='transactions') {
        const keepAll=s.all && s.route==='transactions'
        if(!editing) resetFilters()
        if(!keepAll) s.month=x.date.slice(0,7)
        s.all=keepAll
      }
    })
  },false,editing?ib('remove','Delete '+names[key],'Trash2',key+':'+id,'danger-ink push'): '')
}
function remove(key,id) {
  const row=s.data[key].find(x=>x.id===id)
  confirmation('Delete '+names[key]+'?',`Remove “${row.name||row.category}”${key==='groups'?' and all its shared expenses':''}? This can’t be undone.`,'Delete',()=>commit(data=>{
    data[key]=data[key].filter(x=>x.id!==id)
    if(key==='groups') data.splits=data.splits.filter(x=>x.group!==id)
  },cap(names[key])+' deleted'),true)
}
function addFunds(id,loan=false) {
  const key=loan?'loans':'goals',row=s.data[key].find(x=>x.id===id)
  const q=loan?loanQuote(row.amount,row.rate,row.months):null
  const remaining=loan?q.total-row.paid:row.target-row.current
  modal(loan?'Log payment':'Add savings',`<p>${h(row.name)} · ${money(remaining)} remaining. This updates the tracker only and leaves cash transactions unchanged.</p>`+
    amountField('Amount (₹)','amount',loan?Math.min(q.emi||remaining,remaining):undefined),'Save',v=>commit(data=>{
      const value=paise(v.amount)
      ensure(value<=remaining,'Enter an amount up to '+money(remaining)+'.')
      data[key].find(x=>x.id===id)[loan?'paid':'current']+=value
    },loan?'Payment recorded':'Savings updated'))
}
function schedule(id) {
  const loan=s.data.loans.find(x=>x.id===id)
  modal('Repayment schedule',`<p>${h(loan.name)} · ${niceDate(loan.start)} · ${loan.rate}% per year</p>
    <p class="hint">Illustrative monthly schedule. Payments can vary by a few paise as rounding differences are distributed across the term. Actual payments and fees are excluded.</p>
    <div class="table-scroll"><table><thead><tr><th>Month</th><th>EMI</th><th>Interest</th><th>Principal</th><th>Balance</th></tr></thead><tbody>
    ${loanSchedule(loan).map(r=>`<tr><td>${r.month}</td><td>${money(r.payment)}</td><td>${money(r.interest)}</td><td>${money(r.principal)}</td><td>${money(r.balance)}</td></tr>`).join('')}
    </tbody></table></div>`)
}
function monthPicker(year=+s.month.slice(0,4)) {
  const y=+currentMonth().slice(0,4)
  const yearOptions=Array.from({length:y-1899},(_,i)=>y-i)
  modal('Choose a month',`<div class="row">${ib('year','Previous year','ChevronLeft',Math.max(1900,year-1))}
    <select id="year" aria-label="Year">${opts(yearOptions,year)}</select>${ib('year','Next year','ChevronRight',Math.min(y,year+1))}</div>
    <div class="months">${Array.from({length:12},(_,i)=>{
      const month=`${year}-${String(i+1).padStart(2,'0')}`
      return button('period',asDate(month).toLocaleString('en-US',{month:'short'}),'',s.month===month&&!s.all?'primary':'secondary',month,month>currentMonth()?'disabled':'')
    }).join('')}</div>
    ${button('period','This month','CalendarDays','text',currentMonth())}
    ${s.route==='transactions'?button('period','All dates','CalendarRange','text','all'):''}`)
}
function filters() {
  modal('Filter transactions',filtersForm(s),'Apply filters',v=>{
    ensure(!v.from||!v.to||v.from<=v.to,'Choose an end date on or after the start date.')
    ensure(!v.low||!v.high||+v.low<=+v.high,'The maximum must be at least the minimum.')
    s.filters={q:s.filters.q,...v};s.selected.clear();s.page=0
    if(v.from||v.to) s.all=true
    finish()
  },false,button('clear-filter','Reset','','text push'))
}
function browseCategory(id) {
  const b=budgetStats(s.data,s.month).find(x=>x.id===id)
  resetFilters()
  s.filters={type:'expense',category:b.category}
  if(b.period==='weekly') {s.filters.from=b.start;s.filters.to=b.end;s.all=true}
  navigate('transactions',true)
}
function notifications() {
  const items=alerts(s.data)
  modal('Notifications',items.length?`<p>Based on today’s budgets and the next seven days.</p>`+items.map(([r,glyph,label,note])=>`<a class="notice" href="#${r}">${icon(glyph)}<span><b>${h(label)}</b><small>${h(note)}</small></span>${icon('ChevronRight')}</a>`).join(''):empty('Bell','You’re all caught up','Bills due soon, budget alerts and goal deadlines will appear here.'))
}
function breakdown() {
  const rows=categories(monthRows(s.data.transactions,s.month).filter(t=>t.type==='expense'))
  modal('Spending breakdown',`<p>${monthName(s.month)} · ${money(sum(rows))}</p>`+rows.map(t=>`<div><div class="row"><b>${h(t.name)}</b><span>${money(t.amount)} · ${percent(t.amount,sum(rows))}%</span></div>${meter(percent(t.amount,sum(rows)))}</div>`).join('')+link('transactions','View transactions'))
}
function rowActions(id) {
  const tx=s.data.transactions.find(x=>x.id===id)
  modal(tx.name,`<p>${niceDate(tx.date)} · ${h(tx.category)} · ${money(tx.amount)}</p>${button('edit','Edit transaction','Pencil','secondary','transactions:'+id)}${button('duplicate','Duplicate','Copy','secondary',id)}${button('remove','Delete transaction','Trash2','danger-outline','transactions:'+id)}`)
}
function editPlan() {
  modal('Safe to spend',planForm(s.data)+(s.demo?'<p class="hint">Demo changes reset on refresh.</p>':''),'Save plan',v=>{
    const plan=readPlan(v)
    return commit(data=>{data.plan=plan},'Spending plan saved',()=>{
      if(s.route!=='spend'){s.route='spend';location.hash='spend';window.scrollTo(0,0)}
    })
  },false,s.data.plan?button('remove-plan','Remove','','text danger-ink push'):'')
}
function refreshPurchase() {
  const form=$('#purchase-check')
  if(!form)return
  const {price,category}=form.elements
  $('#purchase-result').innerHTML=purchaseResult(s.data,spendingPlan(s.data),price.value,category.value)
}
function refreshRows() {$('#rows').innerHTML=txList(s)}
function mobileNav(open) {
  root.classList.toggle('nav-open',open)
  $('main').inert=open
  if(open) $('#nav .mobile-only').focus()
  else $('[data-action="nav"]').focus()
}
const commands={
  'bank-connect':connectBank,'bank-disconnect':disconnectBank,'bank-exit':exitBank,
  'bank-sync':()=>refreshBanks(),'bank-post':refreshBanks,'bank-review':reviewPosting,
  close:hideModal, nav:()=>mobileNav(true),'close-nav':()=>mobileNav(false),
  start, create:()=>createWorkspace(),workspace,help:guide,settings:()=>navigate('settings'),
  lock:()=>lock(),demo:()=>{startDemo();navigate('overview')},
  'reset-demo':()=>confirmation('Reset demo?','Replace all changes to the sample data.','Reset',()=>{startDemo();navigate('overview')}),
  theme:()=>{dark=!dark;s.dark=dark;try{localStorage.setItem(themeKey,dark?'dark':'light')}catch{}render()},
  backup:()=>backup(), 'raw-backup':()=>backup(true), restore,change:changePassword,erase:()=>destructive(),'reset-locked':()=>destructive(true),
  later:()=>{s.remindLater=true;render()},
  plan:editPlan,
  'remove-plan':()=>confirmation('Remove this plan?','Only your payday and reserve settings will be removed. All records and goals will stay in place.','Remove plan',()=>commit(data=>{data.plan=null},'Spending plan removed'),true),
  price:id=>{$('#purchase-check [name=price]').value=id;refreshPurchase()},
  rename:()=>modal('Rename workspace',nameField('Your name',s.data.name,'name',40),'Save',v=>commit(data=>{data.name=v.name.trim()},'Workspace renamed')),
  opening:()=>modal('Edit opening balance',openingField(s.data.opening/100),'Save',v=>commit(data=>{data.opening=openingBalance(v.opening)},'Opening balance updated')),
  month:()=>monthPicker(),year:id=>monthPicker(+id),
  period:id=>{s.all=id==='all';if(!s.all)s.month=id;s.selected.clear();s.page=0;delete s.filters.from;delete s.filters.to;finish()},
  alerts:notifications,hide:()=>{s.hidden=!s.hidden;render()},breakdown,
  new:key=>editor(key),edit:id=>editor(...id.split(':')),remove:id=>remove(...id.split(':')),duplicate:id=>editor('transactions',id,true),more:rowActions,
  csv:importCSV,'payment-text':paymentText,template:()=>download(asCsv([])+'\r\n','Finsmart-template.csv','text/csv;charset=utf-8'),
  export:()=>exportOptions(),'all-csv':()=>exportOptions(true),'download-csv':id=>exportRows('download-csv',id==='all'),'print-rows':id=>exportRows('print-rows',id==='all'),
  print:()=>window.print(),filter:filters,'reset-filter':()=>{resetFilters();s.all=true;finish()},'clear-filter':()=>{resetFilters();finish()},
  prev:()=>{s.page--;refreshRows();window.scrollTo(0,0)},next:()=>{s.page++;refreshRows();window.scrollTo(0,0)},
  bulk:()=>confirmation('Delete transactions?',`Delete ${s.selected.size} selected entries across all pages? This can’t be undone.`,'Delete',()=>commit(data=>{data.transactions=data.transactions.filter(x=>!s.selected.has(x.id))},'Transactions deleted'),true),
  category:browseCategory,contribute:id=>addFunds(id),repay:id=>addFunds(id,true),schedule,
  pay:id=>{
    const b=s.data.bills.find(x=>x.id===id)
    confirmation('Mark bill paid?',`Record ${money(b.amount)} for ${b.name} as an expense today and ${b.frequency==='once'?'remove this reminder':'advance the due date by one period'}? No payment will be sent.`,'Record payment',()=>commit(data=>payBill(data,id,today()),'Expense recorded'))
  },
  split:id=>editor('splits','',false,s.data.groups.find(x=>x.id===id)),
  settle:id=>confirmation('Update settlement?','Toggle the settlement for all members of this expense. This changes the group balances only.','Confirm',()=>commit(data=>{const x=data.splits.find(x=>x.id===id);x.settled=!x.settled},'Settlement updated')),
  tool:id=>{s.tool=id;render()}
}
document.addEventListener('click',e=>{
  if(busy){e.preventDefault();return}
  const el=e.target.closest('[data-action]')
  if(el) {
    try {commands[el.dataset.action](el.dataset.id)}catch(err){showError(err)}
    return
  }
  const nav=e.target.closest('a[href^="#"]')
  if(nav&&s) {
    e.preventDefault()
    if(nav.hash==='#main') {$('#main').focus();return}
    if(nav.matches('.notice[href="#budgets"]')||nav.closest('.formula-card'))s.month=currentMonth()
    navigate(nav.hash.slice(1))
  }
})
document.addEventListener('submit',async e=>{
  e.preventDefault()
  if(busy) return
  const form=e.target
  const v=Object.fromEntries(new FormData(form))
  if(form.id==='calc') {$('#answer').innerHTML=answer(s.tool,v);return}
  if(form.id==='purchase-check'){
    if(s.bank){refreshPurchase();return}
    if(s.viewDay!==today()){render();notify('The date changed. Check your updated plan.');return}
    try{
      editor('transactions','',false,null,{type:'expense',category:v.category,amount:paise(v.price),date:today()})
    }catch(error){$('#purchase-result').textContent=error.message}
    return
  }
  busy=true
  const submit=form.querySelector('button[type="submit"]')
  if(submit) submit.disabled=true
  try {
    if(form.id==='unlock'){
      const payload=readVault(),result=await unseal(payload,v.password)
      ensure(payload===readVault(),'Workspace updated. Try unlocking again.')
      enter(result.data,result.access,payload)
    } else if(submitModal) await submitModal(v)
  } catch(err){showError(err)}
  finally{
    busy=false
    if(submit) submit.disabled=false
    if(lockPending) lock('Workspace locked. Unlock again to see the latest data.')
  }
})
document.addEventListener('change',e=>{
  const el=e.target
  if(el.id==='bank-choice'&&s?.bank&&!busy){
    s.bank.selected=el.value
    render()
    $('#bank-choice')?.focus({preventScroll:true})
    return
  }
  if(el.id==='chart-period'){s.chart=+el.value;render();$('#chart-period').focus()}
  if(el.id==='year') monthPicker(+el.value)
  if(el.name==='type'&&el.type==='radio') $('#category-block').innerHTML=catPick(s.data,el.value)
  if(el.name==='category'&&$('#custom-category')){
    $('#custom-category').hidden=!!el.value
    if(!el.value) $('[name="newCategory"]').focus()
  }
  if(el.id==='check-page'){
    document.querySelectorAll('.select-row').forEach(box=>el.checked?s.selected.add(box.value):s.selected.delete(box.value))
    refreshRows();$('#check-page').focus()
  }
  if(el.classList.contains('select-row')){
    if(el.checked)s.selected.add(el.value);else s.selected.delete(el.value)
    refreshRows();$(`.select-row[value="${el.value}"]`).focus()
  }
})
document.addEventListener('input',e=>{
  const el=e.target
  if(el.closest('#purchase-check'))refreshPurchase()
  if(el.id==='search') {s.filters.q=el.value;s.page=0;s.selected.clear();refreshRows()}
  if(el.closest('#calc')) {
    const f=$('#calc')
    $('#answer').innerHTML=f.checkValidity()?answer(s.tool,Object.fromEntries(new FormData(f))):'<p>Fill in each field within the displayed limits.</p>'
  }
})
dialog.addEventListener('cancel',e=>{e.preventDefault();if(!busy)hideModal()})
window.addEventListener('hashchange',()=>{if(s&&!busy&&s.route!==routeName()) navigate(routeName())})
window.addEventListener('afterprint',()=>$('#print').replaceChildren())
window.addEventListener('resize',()=>{if(innerWidth>930&&root.classList.contains('nav-open'))mobileNav(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open&&root.classList.contains('nav-open'))mobileNav(false)})
window.addEventListener('storage',e=>{
  if(e.key===STORAGE_KEY||e.key===null) {
    if(s&&!s.demo)lock('Workspace changed in another tab. Please unlock again.')
    else if(!s&&e.newValue===null)boot()
  }
})
function expired() {
  if(access&&Date.now()-lastActive>=TIMEOUT){lock('Locked after inactivity.');return true}
  return false
}
for(const name of ['keydown','pointerdown','scroll','input']) document.addEventListener(name,()=>{if(!expired())lastActive=Date.now()},{capture:true,passive:true})
function refreshDay() {
  if(expired()||!s||busy||dialog.open||s.viewDay===today())return
  // Refresh date-sensitive screens without losing an in-progress purchase check
  // or jumping out of the search box. Never replace an open entry form.
  if(!['banks','spend','overview','transactions','budgets','insights','goals','bills'].includes(s.route))return
  const search=document.activeElement===$('#search')
  const active=document.activeElement.name
  const draft=$('#purchase-check')&&new FormData($('#purchase-check'))
  const drawer=root.classList.contains('nav-open')
  render()
  if(draft&&$('#purchase-check')){
    for(const [name,value] of draft)$('#purchase-check').elements[name].value=value
    refreshPurchase()
    if(active)$('#purchase-check').elements[active]?.focus({preventScroll:true})
  }
  if(search)$('#search').focus({preventScroll:true})
  if(drawer)mobileNav(true)
}
setInterval(refreshDay,15000)
document.addEventListener('visibilitychange',refreshDay)
window.addEventListener('pagehide',()=>{if(access)lock()})
const demoLinks=rememberedBanks()
if(demoLinks.length)resumeBankDemo(demoLinks)
else boot()
if('serviceWorker' in navigator && location.protocol!=='file:' && document.querySelector('link[rel=manifest]')) {
  navigator.serviceWorker.register('./sw.js').catch(()=>notify('Offline caching is unavailable. Keep a backup.'))
}
