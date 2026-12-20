import {cap,opts,h} from './ui.js'
import {currentMonth,dateIn,daysIn,ensure,expenses,incomes,loanQuote,paise,today,uuid,distinctCategories} from './model.js'
export const field=(label,key,value='',attrs='',type='text')=>`<label>${h(label)}<input type="${type}" name="${key}" value="${h(value)}" ${attrs}></label>`
export const nameField=(label='Name',value='',key='name',max=80)=>field(label,key,value,`required maxlength="${max}" pattern=".*\\S.*" autocomplete="off"`)
export const openingField=(value='')=>field('Opening balance (₹, optional)','opening',value,'min="-999999999.99" max="999999999.99" step="0.01" inputmode="decimal" placeholder="0.00"','number')+
  '<p class="hint">Enter the balance before your first transaction. This amount is excluded from income and savings.</p>'
export const amountField=(label='Amount (₹)',key='amount',value,zero=false)=>field(label,key,value==null?'':value/100,`inputmode="decimal" required min="${zero?0:0.01}" step="0.01" max="999999999.99" placeholder="0.00"`,'number')
const numeric=(label,key,value,max,step=1,min=0)=>field(label,key,value,`required min="${min}" max="${max}" step="${step}"`,'number')
export const dateField=(label,key,value='',max='9999-12-31',required=true)=>field(label,key,value,`${required?'required':''} min="1900-01-01" max="${max}"`,'date')
export const passwordField=(label,key='password',create=false)=>field(label,key,'',`required ${create?'minlength="12"':''} maxlength="256" autocomplete="${create?'new':'current'}-password"`,'password')
export const newPassword=()=>passwordField('New password (12+ characters)','password',true)+passwordField('Confirm password','confirm',true)
export const pick=(label,key,values,value='')=>`<label>${label}<select name="${key}">${opts(values,value)}</select></label>`
export const columns=(...children)=>`<div class="columns">${children.join('')}</div>`
const withSaved=(list,value)=>value&&!list.includes(value)?[value,...list]:list
export const names={transactions:'transaction',budgets:'budget',bills:'bill',goals:'goal',investments:'investment',loans:'loan',groups:'group',splits:'shared expense'}
const unique=list=>Array.from(new Set(list))
export function categoryList(data,type) {
  return distinctCategories([...(type==='income'?incomes:expenses),...data.transactions.filter(x=>x.type===type).map(x=>x.category),...(type==='expense'?data.budgets.map(x=>x.category):[])])
}
export function catPick(data,type,value) {
  return pick('Category','category',[...distinctCategories(withSaved(categoryList(data,type),value)),['','New category…']],value||(type==='income'?'Salary':'Food'))+
    `<div id="custom-category" hidden>${field('New category','newCategory','','maxlength="36"')}</div>`
}
export function entryForm(s,key,x={},group=null) {
  const {data,month}=s
  const date=x.date||((!s.all||s.route!=='transactions')&&month<currentMonth()?dateIn(month,daysIn(month)):today())
  const name=label=>nameField(label,x.name)
  const amount=(label)=>amountField(label,'amount',x.amount)
  const type=(list)=>pick('Type','type',withSaved(list,x.type),x.type)
  const kind=x.type||'expense'
  switch(key) {
    case 'transactions':
      return `<div class="segmented">${['expense','income'].map(v=>`<label><input type="radio" name="type" value="${v}" ${v===kind?'checked':''}><span>${cap(v)}</span></label>`).join('')}</div>`+
        amount()+name('Description')+columns(`<div id="category-block">${catPick(data,kind,x.category)}</div>`,dateField('Date','date',date,today()))+field('Note (optional)','note',x.note,'maxlength="160"')
    case 'budgets':
      return catPick(data,'expense',x.category)+amount('Spending limit (₹)')+pick('Repeats','period',[['monthly','Monthly'],['weekly','Weekly']],x.period)
    case 'goals':
      return name('Goal name')+pick('Category','category',withSaved(['Emergency','Travel','Education','Electronics','Vehicle','Housing','Retirement','Other'],x.category),x.category)+columns(amountField('Target (₹)','target',x.target),amountField('Saved (₹)','current',x.current??0,true))+dateField('Target date (optional)','deadline',x.deadline,'9999-12-31',false)
    case 'bills':
      return name('Bill name')+amount()+catPick(data,'expense',x.category||'Bills')+columns(dateField('Next due date','due',x.due||today()),pick('Repeat','frequency',[['monthly','Monthly'],['quarterly','Quarterly'],['yearly','Yearly'],['once','Once']],x.frequency))
    case 'investments':
      return name('Holding name')+type(['Stocks','Mutual funds','Bonds','Fixed deposit','Real estate','Gold','Crypto','Other'])+columns(amount('Invested (₹)'),amountField('Current value (₹)','value',x.value,true))+dateField('Purchase date','date',x.date||today(),today())
    case 'loans':
      return name('Loan name')+type(['Personal','Home','Vehicle','Education','Business','Other'])+amount('Original principal (₹)')+
        columns(numeric('Annual rate (%)','rate',x.rate??8,100,.01),numeric('Term (months)','months',x.months||24,600,1,1))+
        columns(dateField('Start date','start',x.start||today(),today()),amountField('Paid incl. interest (₹)','paid',x.paid||0,true))
    case 'groups':{
      const locked=data.splits.some(t=>t.group===x.id)
      return name('Group name')+field('Members, including yourself','members',x.members?.join(', '),`required maxlength="680" placeholder="You, Aditi, Ravi" ${locked?'readonly':''}`)+`<p class="hint">${locked?'Membership is fixed while the group has expenses.':'Enter 2–20 different names separated by commas.'}</p>`+amountField('Spending limit (₹, 0 for none)','amount',x.amount||0,true)
    }
    case 'splits':
      return `<p>Split equally between ${group.members.length} members of ${h(group.name)}. Any extra paise go to the first members listed.</p>`+name('Description')+amount()+pick('Paid by','payer',group.members)+dateField('Date','date',today(),today())
  }
}
export function entry(key,values,current={},group) {
  const v=values
  const base={id:current.id||uuid(),name:v.name?.trim()}
  const category=(v.category||v.newCategory||'').trim()
  if('category' in v) ensure(category,'Enter a category.')
  const val=()=>paise(v.amount)
  switch(key) {
    case 'transactions':return {...base,category,type:v.type,date:v.date,note:v.note.trim(),amount:val(),...(current.billPayment&&v.type==='expense'?{billPayment:true}:{})}
    case 'budgets':return {id:base.id,category,amount:val(),period:v.period}
    case 'goals':return {...base,category,target:paise(v.target),current:paise(v.current,true),deadline:v.deadline}
    case 'bills':return {...base,category,amount:val(),frequency:v.frequency,due:v.due,anchor:v.due===current.due?current.anchor:+v.due.slice(8)}
    case 'investments':return {...base,type:v.type,amount:val(),value:paise(v.value,true),date:v.date}
    case 'loans':{
      const x={...base,type:v.type,amount:val(),rate:+v.rate,months:+v.months,start:v.start,paid:paise(v.paid,true)}
      ensure(x.paid<=loanQuote(x.amount,x.rate,x.months).total,'Payments exceed the total scheduled amount.')
      return x
    }
    case 'groups':{
      const members=v.members.split(',').map(x=>x.trim())
      ensure(members.length>=2&&members.length<=20&&members.every(m=>m.length&&m.length<=32)&&unique(members.map(m=>m.toLowerCase())).length===members.length,'Use 2–20 distinct names of 1–32 characters each.')
      return {...base,members,amount:paise(v.amount,true)}
    }
    case 'splits':return {...base,group:group.id,date:v.date,payer:v.payer,amount:val(),settled:false}
  }
}
export function filtersForm(s) {
  const f=s.filters
  const cats=distinctCategories([...(f.category?[f.category]:[]),...s.data.transactions.map(x=>x.category)]).sort()
  return columns(pick('Type','type',[['','All types'],['expense','Expense'],['income','Income']],f.type),pick('Category','category',[['','All categories'],...cats],f.category))+
    `<p class="hint">Entering a date range replaces the month selection.</p>`+
    columns(dateField('From','from',f.from,'9999-12-31',false),dateField('Through','to',f.to,'9999-12-31',false))+
    columns(...['low','high'].map((key,i)=>field(i?'Maximum (₹)':'Minimum (₹)',key,f[key],'min="0" max="999999999.99" step="0.01" inputmode="decimal"','number')))+
    pick('Order','sort',[['newest','Newest first'],['oldest','Oldest first'],['largest','Largest first'],['smallest','Smallest first']],f.sort)
}
