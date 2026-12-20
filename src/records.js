import {blank, collectionNames, ensure, isDate, loanQuote, MAX, paise, today, uuid, categoryKey} from './model.js'
import {cleanPlan} from './spending.js'

const text=(s,max=80,optional=false)=>typeof s==='string' && (optional||s.trim().length>0) && s.length<=max && !/[\u0000-\u001f\u007f]/.test(s)
const amount=(n,zero=false,limit=MAX)=>Number.isSafeInteger(n) && n>=(zero?0:1) && n<=limit
const identifier=id=>typeof id==='string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id)
const keys={
  transactions:'id name type category amount date note', budgets:'id category amount period',
  bills:'id name category amount frequency due anchor', goals:'id name category target current deadline',
  investments:'id name type amount value date',loans:'id name type amount rate months paid start',
  groups:'id name members amount',splits:'id name group payer amount date settled'
}
const validators={
  transactions:x=>['expense','income'].includes(x.type)&&text(x.category,36)&&text(x.note,160,true)&&isDate(x.date)&&amount(x.amount),
  budgets:x=>text(x.category,36)&&['weekly','monthly'].includes(x.period)&&amount(x.amount),
  bills:x=>amount(x.amount)&&text(x.category,36)&&['monthly','quarterly','yearly','once'].includes(x.frequency)&&isDate(x.due)&&amount(x.anchor,false,31),
  goals:x=>amount(x.target)&&amount(x.current,true)&&(x.deadline===''||isDate(x.deadline))&&text(x.category,36),
  investments:x=>amount(x.amount)&&amount(x.value,true)&&text(x.type,36)&&isDate(x.date),
  loans:x=>amount(x.amount)&&text(x.type,36)&&isDate(x.start)&&Number.isFinite(x.rate)&&x.rate>=0&&x.rate<=100&&amount(x.months,false,600)&&amount(x.paid,true,loanQuote(x.amount,x.rate,x.months).total),
  groups:x=>amount(x.amount,true)&&Array.isArray(x.members)&&x.members.length>=2&&x.members.length<=20&&x.members.every(m=>text(m,32))&&new Set(x.members.map(s=>s.toLowerCase())).size===x.members.length,
  splits:(x,groups)=>amount(x.amount)&&isDate(x.date)&&typeof x.settled==='boolean'&&groups.get(x.group)?.members.includes(x.payer)
}
const object=x=>x && typeof x==='object' && !Array.isArray(x)
export function validate(data) {
  ensure(object(data)&&data.version===2&&text(data.name,40),'This is not a supported Finsmart workspace.')
  const opening=data.opening===undefined?0:data.opening
  ensure(Number.isSafeInteger(opening)&&Math.abs(opening)<=MAX,'Invalid opening balance.')
  const result=blank(data.name,opening),groups=new Map(),budgets=new Set()
  result.plan=cleanPlan(data.plan)
  for (const key of collectionNames) {
    const fields=keys[key].split(' ')
    const ids=new Set()
    ensure(Array.isArray(data[key])&&data[key].length<=20000,'Missing or oversized collection of '+key+'.')
    result[key]=data[key].map((row,index)=>{
      const valid=object(row)&&identifier(row.id)&&!ids.has(row.id)&&(key==='budgets'||text(row.name))&&validators[key](row,groups)
      ensure(valid,'Check '+key+' entry '+(index+1)+'. Some values are missing, invalid or out of range.')
      ids.add(row.id)
      if(key==='groups') groups.set(row.id,row)
      if(key==='budgets') {
        const tag=row.period+'-'+categoryKey(row.category)
        ensure(!budgets.has(tag),'A budget already exists for this category and period. Edit the existing budget instead.')
        budgets.add(tag)
      }
      const item=Object.fromEntries(fields.map(field=>[field,row[field]]))
      if(key==='transactions'&&row.billPayment===true&&row.type==='expense')item.billPayment=true
      return item
    })
  }
  return result
}

// The original Advanced Tools export was denominated in rupees and omitted bill and group records.
export function fromOriginal(old,name) {
  ensure(object(old)&&['transactions','budgets','goals','loans','investments'].every(k=>Array.isArray(old[k])&&old[k].length<=20000),'Select a Finsmart backup or an original Advanced Tools JSON export.')
  const data=blank(name)
  function convert(n,zero=false) {
    ensure(typeof n==='number'&&Number.isFinite(n)&&n>=0,'Invalid amount in original export.')
    return paise(n.toFixed(2),zero)
  }
  data.transactions=old.transactions.map(x=>({id:uuid(),name:x.description,category:x.category,type:x.type,date:x.date,amount:convert(x.amount),note:''}))
  data.budgets=old.budgets.map(x=>({id:uuid(),category:x.category,amount:convert(x.amount),period:x.period}))
  data.goals=old.goals.map(x=>({id:uuid(),name:x.name,category:x.category||'Other',target:convert(x.target),current:convert(x.current??0,true),deadline:x.deadline||''}))
  data.loans=old.loans.map(x=>({id:uuid(),name:x.name,type:x.type,amount:convert(x.amount),rate:x.rate,months:x.tenure,paid:convert(x.paid??0,true),start:x.startDate||today()}))
  data.investments=old.investments.map(x=>({id:uuid(),name:x.name,type:x.type,amount:convert(x.amount),value:convert(x.currentValue,true),date:x.date}))
  return validate(data)
}

// Read only an amount and direction. Never copy the supplied message into a record.
export function paymentDraft(text) {
  ensure(!/\b(?:otp|pin|one[- ]time|password|cvv|passcode|verification|failed|failure|unsuccessful|declined|pending|cancelled|canceled|request(?:ed)?|reversed|reversal|not|never|unpaid|scheduled|initiated|will|would|if|attempted|rejected|denied|[a-z]+n['’]t)\b/i.test(text),
    'Use a completed payment excerpt without codes, requests or private information.')
  const found=Array.from(text.matchAll(/₹|\b(?:inr|rs)(?![a-z])\.?/gi))
  ensure(found.length===1,'Include just one payment amount with ₹, Rs or INR. Remove any available balance.')
  const after=text.slice(found[0].index+found[0][0].length).trimStart()
  const value=after.match(/^\d+(?:,\d+)*(?:\.\d+)?/)?.[0]||''
  const suffix=after.slice(value.length)
  const grouped=/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/
  // Refuse truncated numbers, unsupported scales and fragments of a second amount.
  ensure(grouped.test(value)&&!/^[\p{L}\p{N}]|^\s*[.,]*\s*\d|^\s*(?:k|m|l|lacs?|lakhs?|cr|crores?|thousand|million)\b/iu.test(suffix),
    'Use one amount in rupees, for example ₹1,250.50. Check digit grouping and omit abbreviations.')
  const sent=/\b(?:debited|paid|sent|spent|withdrawn|purchase)\b/i.test(text)
  const received=/\b(?:credited|received|deposited|refunded)\b/i.test(text)
  ensure(sent!==received,'Include a single direction, such as “paid” or “received”.')
  return {amount:paise(value.replaceAll(',','')),type:sent?'expense':'income'}
}
const csvFields=['Date','Description','Type','Category','Amount','Note']
const guarded=/^[\s\uFEFF]*[=+\-@\t\r\n＝＋－＠]/u
function csvCell(value) {
  let s=String(value)
  if (guarded.test(s)||s.startsWith("'")) s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
}
export function asCsv(rows) {
  return '\uFEFF'+[csvFields,...rows.map(r=>[r.date,r.name,r.type,r.category,(r.amount/100).toFixed(2),r.note])].map(row=>row.map(csvCell).join(',')).join('\r\n')
}
function cells(line) {
  const fields=[]
  let cur='',quoted=false,closed=false
  for(let i=0;i<line.length;i++) {
    const c=line[i]
    if(quoted) {
      if(c!=='"') cur+=c
      else if(line[i+1]==='"'){ cur+='"'; i++ }
      else { quoted=false; closed=true }
    } else if(c===',') {
      fields.push(cur.trim()); cur=''; closed=false
    } else if(c==='"'&&!cur&&!closed) quoted=true
    else {
      ensure(c!=='"'&&(!closed||c===' '),'Check the CSV quotation marks.')
      cur+=c
    }
  }
  ensure(!quoted,'Remove line breaks or unclosed quotes in the CSV.')
  fields.push(cur.trim())
  return fields
}
export function readCsv(raw,existing) {
  const lines=raw.trim().split(/\r\n?|\n/).filter(x=>x.trim())
  ensure(lines.length>=2 && lines.length<=20001,'Use 1 to 20,000 transactions and a header row.')
  const first=lines.shift()
  const headers=cells(first).map(h=>h.toLowerCase())
  const ownFormat=first===csvFields.map(csvCell).join(',')
  ensure([5,6].includes(headers.length)&&headers.every((x,i)=>x===csvFields[i].toLowerCase()),'Use columns Date, Description, Type, Category, Amount and optionally Note, in that order.')
  const tag=t=>JSON.stringify([t.date,t.name,t.type,categoryKey(t.category),t.amount,t.note])
  const seen=new Set(existing.map(tag)),items=[]
  for (let i=0;i<lines.length;i++) {
    const row=cells(lines[i])
    // Undo exactly one spreadsheet guard in a Finsmart-formatted export.
    // A saved literal apostrophe was doubled, so it survives repeated round trips.
    if(ownFormat)for(const col of [1,3,5]){
      const cell=row[col]
      if(cell?.startsWith("'")&&(cell.startsWith("''")||guarded.test(cell.slice(1))))row[col]=cell.slice(1)
    }
    const [date,name,type,category,value,note='']=row
    const err='Check CSV row '+(i+2)+'. Use YYYY-MM-DD, income or expense, and a positive amount in rupees.'
    ensure(row.length===headers.length,err)
    let amount
    try { amount=paise(value) } catch { throw new Error(err) }
    const tx={id:uuid(),date,name,type:type.toLowerCase(),category,amount,note}
    ensure(text(name)&&validators.transactions(tx),err)
    ensure(date<=today(),'CSV row '+(i+2)+' is dated in the future. Import completed transactions only.')
    if (!seen.has(tag(tx))) items.push(tx)
    seen.add(tag(tx))
  }
  return {items,skipped:lines.length-items.length}
}
