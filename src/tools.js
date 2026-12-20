import {quote, money, paise} from './model.js'
import {opts, icon, metric, h} from './ui.js'

const tools={
  emi:['Loan EMI','Loan amount (₹)','Annual interest (%)','Term (months)',500000,8.5,60,'Monthly EMI','A fixed annual rate on the reducing balance, with equal monthly payments. Fees are excluded.'],
  sip:['SIP','Monthly contribution (₹)','Annual return (%)','Duration (years)',5000,10,10,'Projected value','Assumes contributions at the start of each month and monthly compounding.'],
  compound:['Compound interest','Principal (₹)','Annual return (%)','Duration (years)',100000,8,10,'Future value','Assumes a constant annual rate with your chosen compounding interval.'],
  inflation:['Inflation','Current cost (₹)','Annual inflation (%)','Duration (years)',50000,5,10,'Future cost','Estimates the cost of the same purchase if the price changes at a constant annual rate.'],
  retirement:['Retirement','Monthly expenses today (₹)','Annual inflation (%)','Years until retirement',30000,5,25,'Estimated fund','Multiplies annual spending at retirement by the number of retirement years. Assumes zero real return after retirement.'],
  tax:['Tax estimate','Taxable income (₹)','Effective tax rate (%)','',800000,12,1,'Estimated tax','Enter your own effective tax rate. This simple percentage estimate does not apply tax slabs, deductions, cess or rebates.']
}
export function calculator(s) {
  const [name,amount,rate,term,a,r,n]=tools[s.tool]
  const input=(title,key,value,min,max,step=1)=>`<label>${title}<input required type="number" inputmode="${step===1?'numeric':'decimal'}" name="${key}" min="${min}" step="${step}" max="${max}" value="${value}"></label>`
  return `<div class="tool-tabs">${Object.entries(tools).map(([kind,[title]])=>`<button type="button" class="btn ${s.tool===kind?'primary':'secondary'}" aria-pressed="${s.tool===kind}" data-action="tool" data-id="${kind}">${title}</button>`).join('')}</div>
    <div class="cards calc-cards"><form class="card stack" id="calc"><h2>${name} calculator</h2>
      ${input(amount,'amount',a,.01,999999999.99,.01)}${input(rate,'rate',r,0,100,.01)}
      ${term?input(term,'term',n,1,s.tool==='emi'?600:80):''}
      ${s.tool==='retirement'?input('Years in retirement','times',25,1,80):s.tool==='compound'?`<label>Compounding<select name="times">${opts([[1,'Annually'],[2,'Half-yearly'],[4,'Quarterly'],[12,'Monthly']],1)}</select></label>`:''}
      <button class="btn primary" type="submit">${icon('Calculator',17)}Calculate</button>
    </form><section class="card calc-result"><div id="answer" aria-live="polite">${answer(s.tool,{amount:a,rate:r,term:n,times:s.tool==='retirement'?25:1})}</div>
    <p class="sub">Illustrative estimates only. Actual costs and returns may differ.</p></section></div>`
}
export function answer(kind,values) {
  const [,,,,,,,title,note]=tools[kind]
  try {
    const result=quote(kind,{amount:paise(values.amount),rate:Number(values.rate),term:Number(values.term||1),times:Number(values.times||1)})
    const extras=kind==='emi'?[['Total payable',result.total],['Interest',result.interest]]:kind==='tax'?[['After tax',result.net]]:kind==='retirement'?[['First year of retirement',Math.round(result.total/Number(values.times))]]:[['Principal',result.cost],[kind==='inflation'?'Increase':'Growth',result.interest]]
    return `${metric(title,money(result.emi??result.total),'','good')}<div class="calc-extras">${extras.map(([label,value])=>metric(label,money(value))).join('')}</div><p>${note}</p>`
  } catch(error){return `<p class="error">${h(error.message)}</p>`}
}
