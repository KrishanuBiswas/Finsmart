import {banks,scenarios,eventLimit} from './bank-demo.js'
import {money,niceDate,monthRows,summary,currentMonth,expenses,incomes} from './model.js'
import {h,button,ib,icon,link,head,opts,tile} from './ui.js'
import {spendingStrip} from './planner.js'

const badge=b=>`<span class="bank-logo ${b.id}">${icon(b.glyph,25)}</span>`
const details=b=>`<div class="bank-identity">${badge(b)}<div><b>${b.name}</b><small>${b.type} · •• ${b.last4}</small></div></div>`
const findBank=id=>banks.find(b=>b.id===id)
const txBank=tx=>findBank(tx.id.split('_')[1])
const clock=stamp=>new Date(stamp).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})
const demoTag=`<span class="bank-flag">${icon('FlaskConical',15)}Simulation</span>`

function cardArt() {
  const waves=Array.from({length:24},(_,i)=>`<path d="M-24 ${78+i*6} Q64 ${190+i*3} 150 ${107+i*3} T306 ${65+i*5}"/>`).join('')
  return `<svg class="bank-art" viewBox="0 0 380 236" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="bank-mint" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="#dbffe8"/><stop offset="1" stop-color="#77d6aa"/>
      </linearGradient>
      <linearGradient id="bank-jade" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="#248773"/><stop offset="1" stop-color="#04352e"/>
      </linearGradient>
      <clipPath id="bank-curve"><rect width="242" height="146" rx="18"/></clipPath>
    </defs>
    <g transform="translate(31 54) rotate(-12 121 73)">
      <rect width="242" height="146" rx="18" fill="url(#bank-mint)" stroke="#e1ffed"/>
      <g clip-path="url(#bank-curve)" stroke="#007154" stroke-opacity=".33">${waves}</g>
      <path d="M24 29 h30 m-30 7 h20" stroke="#0b614f" stroke-width="4" stroke-linecap="round"/>
    </g>
    <g transform="translate(111 59) rotate(10 121 73)">
      <rect width="242" height="146" rx="18" fill="url(#bank-jade)" stroke="#91d6b3"/>
      <g clip-path="url(#bank-curve)" stroke="#94eabd" stroke-opacity=".27">${waves}</g>
      <rect x="21" y="21" width="36" height="27" rx="6" fill="#ffd584"/>
      <path d="M31 21v27m16-27v27M21 34h10m16 0h10M31 29h16m-16 10h16" stroke="#ab772c"/>
      <g stroke="#cdfce1" stroke-linecap="round" stroke-width="2.4"><path d="M194 31q3 4 0 8m6-12q6 8 0 16m6-20q9 12 0 24m6-28q12 16 0 32"/></g>
      <path d="M23 103h109" stroke="white" stroke-width="5" stroke-dasharray="1 10" stroke-linecap="round"/>
      <path d="M23 122h58" stroke="#b5ead1" stroke-width="4" stroke-linecap="round"/>
      <circle cx="194" cy="112" r="13" fill="#fcbe64"/><circle cx="210" cy="112" r="13" fill="#e6faaf" opacity=".85"/>
    </g>
  </svg>`
}
function bankIntro() {
  return `<section class="card bank-intro">
    <div>${demoTag}<h2>See where your money goes.</h2>
    <p>Connect a fictional account to try automatic balances, spending categories and daily estimates. No real bank details needed.</p></div>
    ${cardArt()}
  </section>
  <section class="bank-choices">${head('Choose a demo account')}
    <div class="bank-pair">${banks.map(b=>`<article class="card bank-choice">
      ${details(b)}
      ${button('bank-connect','Connect','Link2','primary',b.id,`aria-label="Connect ${b.name}"`)}
    </article>`).join('')}</div>
  </section>
  <section class="card bank-steps">
    ${[['RefreshCw','Automatic updates','Get a balance and recent transactions when you connect.'],
      ['Tags','Spending categories','Review categories and correct any that don’t fit.'],
      ['ShieldCheck','Separate demo','Your personal records stay untouched. Exit to remove the sample accounts.']].map(([symbol,title,note])=>
        `<div>${icon(symbol,21)}<div><h3>${title}</h3><small>${note}</small></div></div>`).join('')}
  </section>`
}
export function bankConsent(id,personal) {
  return `<div class="bank-review">${details(findBank(id))}${demoTag}</div>
    <p>Use this fictional account to try automatic tracking. Finsmart will show its sample balance and recent transactions in a separate demo.</p>
    <div class="bank-permissions">
      <div>${icon('Eye',18)}<span><b>Read-only simulation</b><small>No real payments, credentials or bank access.</small></span></div>
      <div>${icon('RefreshCw',18)}<span><b>Sync on connect and reload</b><small>This tab remembers sample accounts and simulated payments until you exit. Other demo edits reset on reload.</small></span></div>
      <div>${icon('Unlink',18)}<span><b>Disconnect whenever you want</b><small>Remove individual accounts or exit the entire bank demo.</small></span></div>
    </div>
    ${personal?'<p class="hint">Your personal workspace will lock. Unlock it again when you return.</p>':''}`
}

export function postingReview(tx) {
  const b=txBank(tx)
  return `<div class="bank-review">${details(b)}${demoTag}</div>
    <div class="row"><strong>${tx.type==='income'?'+':'−'}${money(tx.amount)}</strong><span>${niceDate(tx.date)}</span></div>
    <label>Category<select name="category">${opts(tx.type==='income'?incomes:expenses,tx.category)}</select></label>
    <p class="hint">The amount and date come from the sample statement. Category edits apply to this demo until you reload.</p>`
}

function accountList(s) {
  return `<section class="card bank-accounts">${head('Your accounts',`${icon('ShieldCheck',19)}`)}
    ${banks.map(b=>{
      const a=s.bank.accounts.find(x=>x.id===b.id)
      return `<div class="bank-account" data-bank="${b.id}">${details(b)}
        ${a?`<b>${s.hidden?'••••':money(a.balance)}</b>${ib('bank-disconnect','Disconnect '+b.name,'Unlink',b.id)}`:
        button('bank-connect','Connect','Plus','tint',b.id,`aria-label="Connect ${b.name}"`)}
      </div>`
    }).join('')}
  </section>`
}

function candidates(s) {
  const {links,selected}=s.bank
  const used=links.find(x=>x.id===selected).events.length
  return `<section class="card bank-test">
    ${head('Simulate a transaction',icon('FlaskConical',20))}
    <p class="sub">Choose a preset to update the balance, category totals and spending plan instantly.</p>
    <label>Demo account<select id="bank-choice">${opts(links.map(({id})=>[id,findBank(id).name+' •• '+findBank(id).last4]),selected)}</select></label>
    <div class="bank-presets">${scenarios.map(x=>`<button type="button" data-action="bank-post" data-id="${x.id}" ${used>=eventLimit?'disabled':''}>
      ${icon(x.glyph,19)}<span>${x.label}</span><b class="${x.direction==='credit'?'good':''}">${x.direction==='credit'?'+':'−'}${money(x.amount)}</b>
    </button>`).join('')}</div>
    ${used>=eventLimit?'<small>Demo limit reached. Disconnect and reconnect this sample to reset it.</small>':''}
  </section>`
}
function recent(s) {
  return `<section class="card bank-feed">${head('Recent activity',link('transactions','View all'))}
    ${s.data.transactions.slice(0,6).map(t=>`<button class="bank-entry" type="button" data-action="bank-review" data-id="${t.id}">
      ${tile(t.category)}<span><b>${h(t.name)}</b><small>${h(t.category)} · •• ${txBank(t).last4}</small></span>
      <small>${niceDate(t.date,false)}</small><b class="${t.type==='income'?'good':''}">${t.type==='income'?'+':'−'}${money(t.amount)}</b>
    </button>`).join('')}
  </section>`
}

export function bankPage(s) {
  if(!s.bank)return bankIntro()
  const {accounts,asOf}=s.bank
  const spent=summary(monthRows(s.data.transactions,currentMonth())).expense
  return `<div class="bank-layout">
    <section class="card bank-total landscape">
      <div class="row">${demoTag}<span class="bank-time">${icon('RefreshCw',14)} Synced ${clock(asOf)}</span></div>
      <div class="balance-title">Combined bank balance${ib('hide',s.hidden?'Show balance':'Hide balance',s.hidden?'EyeOff':'Eye','','',17)}</div>
      <strong>${s.hidden?'••••••':money(accounts.reduce((sum,x)=>sum+x.balance,0))}</strong>
      <span>${accounts.length} ${accounts.length===1?'account':'accounts'} · ${s.hidden?'••••':money(spent)} spent this month</span>
    </section>
    ${accountList(s)}
  </div>
  ${spendingStrip(s)}
  <div class="bank-layout bank-bottom">${recent(s)}<div class="bank-aside">${candidates(s)}
    <div class="bank-foot">${icon('ShieldCheck',19)}<small>Fictional accounts only. Nothing here can move real money or change your personal records.</small></div>
  </div></div>`
}
