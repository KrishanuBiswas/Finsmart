import { money, percent, shortMoney, sum, asDate, monthName, history, categories } from './model.js'

// The build includes only the icons used by the app. User-entered values never become SVG markup.
const shapes=typeof __ICONS__==='undefined'?{}:__ICONS__
export const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function icon(key,size=19,extra='') {
  const paths=Object.hasOwn(shapes,key)?shapes[key]:shapes.Circle
  return `<svg class="icon ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
}
export function button(action,label,symbol='',style='secondary',id='',attrs='') {
  return `<button type="button" class="btn ${style}" data-action="${action}" data-id="${h(id)}" ${attrs}>${symbol?icon(symbol,17):''}${h(label)}</button>`
}
export function ib(action,label,symbol,id='',extra='',size=18) {
  return `<button type="button" class="ib ${extra}" data-action="${action}" data-id="${h(id)}" aria-label="${h(label)}" title="${h(label)}">${icon(symbol,size)}</button>`
}
export const link=(route,label)=>`<a class="link" href="#${route}">${h(label)}${icon('ArrowUpRight',16)}</a>`
export const head=(title,action='',sub='')=>`<div class="row head"><div><h2>${h(title)}</h2>${sub?`<p class="sub">${h(sub)}</p>`:''}</div>${action}</div>`
export const empty=(symbol,title,note='',action='')=>`<div class="empty"><span class="tile">${icon(symbol,24)}</span><h3>${h(title)}</h3>${note?`<p>${h(note)}</p>`:''}${action}</div>`
export const opts=(values,selected)=>values.map(x=>{
  const [v,label]=Array.isArray(x)?x:[x,x]
  return `<option value="${h(v)}"${String(v)===String(selected)?' selected':''}>${h(label)}</option>`
}).join('')
export const cap=s=>s.slice(0,1).toUpperCase()+s.slice(1)
export const metric=(label,value,extra='',color='')=>`<div class="metric"><span>${h(label)}</span><strong class="${color}">${h(value)}</strong>${extra?`<small>${h(extra)}</small>`:''}</div>`
export const summaryCard=(...items)=>`<section class="card metrics">${items.join('')}</section>`
export const tag=(label,kind='')=>`<span class="tag ${kind}">${h(label)}</span>`
export const meter=(pct,tone='')=>`<div class="meter ${tone}" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,pct))}%"></i></div>`
const catMap={
  Food:['Utensils','orange'],Transport:['Car','blue'],Groceries:['ShoppingBasket','lime'],Salary:['BriefcaseBusiness','green'],Freelance:['Laptop','green'],Shopping:['ShoppingBag','violet'],Housing:['House','blue'],Rent:['House','blue'],Health:['HeartPulse','rose'],Education:['GraduationCap','blue'],Travel:['Plane','blue'],Bills:['Zap','amber'],Entertainment:['Clapperboard','rose'],Investment:['ChartNoAxesCombined','green'],Loan:['Landmark','amber'],Emergency:['ShieldCheck','green'],Electronics:['Laptop','violet'],Retirement:['Sun','amber'],Vehicle:['Car','blue']
}
export function tile(name,symbol='Shapes',tone='green') {
  const [glyph,hue]=Object.hasOwn(catMap,name)?catMap[name]:[symbol,tone]
  return `<span class="tile ${hue}">${icon(glyph)}</span>`
}
export function miniChart(values,tone) {
  const max=Math.max(...values),min=Math.min(...values),range=max-min||1
  const points=values.map((v,i)=>[i*300/(values.length-1),max?44-(v-min)/range*36:42])
  const d=points.reduce((s,[x,y],i)=>i===0?`M0 ${y}`:s+` C${x-15} ${points[i-1][1]},${x-12} ${y},${x} ${y}`,'')
  return `<svg class="spark ${tone}" viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="fill-${tone}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs>
    <path d="${d} V64 H0Z" fill="url(#fill-${tone})"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" vector-effect="non-scaling-stroke"/></svg>`
}
export const dot=(i)=>`<i class="dot" style="background:var(--c${i})"></i>`
function scaleTop(max) {
  if(!max) return 1000000
  const size=10**Math.floor(Math.log10(max))
  return ([1,1.2,1.6,2,2.4,3,4,5,6,8,10].find(n=>n*size>=max)||10)*size
}
export function cashChart(data,month,count) {
  const list=history(data.transactions,month,count)
  const max=Math.max(...list.flatMap(m=>[m.income,m.expense]))
  const top=scaleTop(max)
  const tick=n=>n>=100000000?'₹'+Number((n/1e7).toFixed(2))+'L':n>=100000?'₹'+Number((n/100000).toFixed(2))+'k':money(Math.round(n))
  const chosen=opts([[3,'3 months'],[6,'6 months'],[12,'12 months']],count)
  return `<section class="card chart-card">${head('Cash flow',`<label class="compact-select"><select aria-label="Cash flow period" id="chart-period">${chosen}</select>${icon('ChevronDown',15)}</label>`)}
    <div class="legend"><span>${dot(0)}Income</span><span>${dot(1)}Expenses</span></div>
    ${max?`<div class="graph" data-count="${count}" role="group" aria-label="Income and expenses by month">
      <div class="gridlines">${Array.from({length:5},(_,i)=>`<div><span>${tick(top*(1-i/4))}</span></div>`).join('')}</div>
      <div class="barset">${list.map(({month:m,income,expense},i)=>{
        const label=`${monthName(m,false)}, income ${money(income)}, expenses ${money(expense)}`
        return `<button data-action="period" data-id="${m}" class="bar-pair" aria-label="${label}" ${m<'1900-01'?'disabled':''}>
          <i class="bar" style="height:${100*income/top}%"></i><i class="bar out" style="height:${100*expense/top}%"></i>
          <span class="xlabel">${asDate(m).toLocaleString('en-US',{month:'short'})}</span>
          <span class="tip ${i<2?'first':i>=count-2?'last':''}" aria-hidden="true"><b>${monthName(m,false)}</b><span>Income <b>${money(income)}</b></span><span>Expenses <b>${money(expense)}</b></span></span>
        </button>`
      }).join('')}</div></div>`:empty('ChartColumn','No cash flow yet','Record income or expenses to see monthly totals.')}
  </section>`
}
export function donutCard(rows,options={}) {
  const {title='Spending breakdown',key='category',totalLabel='Total spent',action=ib('breakdown','All spending categories','ArrowUpRight','','round'),value='amount'}=options
  const groups=categories(rows,key,value).filter(x=>x.amount)
  const parts=groups.length>5?[...groups.slice(0,4),{name:groups.slice(0,4).some(p=>p.name==='Other')?'Remaining':'Other',amount:sum(groups.slice(4))}]:groups
  const total=sum(parts)
  let offset=0
  const arcs=parts.map((p,i)=>{
    const length=100*p.amount/total
    const gap=parts.length===1?0:Math.min(.77,length*.24)
    const arc=`<circle cx="60" cy="60" r="50" pathLength="100" stroke="var(--c${[0,2,1,3,4][i]})" stroke-dasharray="${length-gap} ${100-length+gap}" stroke-dashoffset="${-offset}" />`
    offset+=length
    return arc
  }).join('')
  return `<section class="card donut-card">${head(title,action)}
    ${total?`<div class="donut-body"><div class="ring"><svg viewBox="0 0 120 120" fill="none" stroke-width="14" aria-hidden="true">${arcs}</svg><div><span>${totalLabel}</span><strong title="${money(total)}">${total>=1e8?shortMoney(total):money(total)}</strong></div></div>
    <div class="allocation">${parts.map((p,i)=>`<div class="row" title="${h(p.name)} · ${money(p.amount)}"><span>${dot([0,2,1,3,4][i])}${h(p.name)}</span><b>${percent(p.amount,total)}%</b></div>`).join('')}</div></div>`:empty('ChartPie','Nothing to chart','A breakdown will appear once you add entries.')}
  </section>`
}
