import {blank, dateIn, monthsTo, shiftDay, shiftMonth, today, uuid} from './model.js'

// All examples are fictional. This workspace is recreated on refresh, never stored.
export function demoData(day=today()) {
  const data=blank('Demo workspace')
  data.plan={payday:shiftDay(day,12),savings:1000000,buffer:4000000,protectGoals:true}
  const period=day.slice(0,7), d=+day.slice(8)
  const months=monthsTo(period,12)
  const incoming=[56000,73500,62000,82500,64500,72500,62000,84200,69500,91800,78000,92500]
  const outgoing=[36200,41500,53400,39350,45890,39600,42500,56500,32300,62200,46750,38450]
  months.forEach((m,i)=>{
    const now=m===period,end=now?d:28
    const add=(n,name,category,amount,type='expense')=>{
      data.transactions.unshift({id:uuid(),date:dateIn(m,Math.min(end,Math.max(n,1))),category,name,amount:amount*100,type,note:''})
    }
    add(1,'Monthly salary','Salary',incoming[i]-12500,'income')
    add(2,'Apartment rent','Housing',now?14000:Math.round(outgoing[i]*0.35))
    add(3,'Electricity bill','Bills',now?2360:1790+i*27)
    add(4,'Metro card','Transport',now?1500:1290+i*40)
    add(5,'Fresh produce','Food',now?2780:1200+i*100)
    add(6,'Mobile recharge','Bills',599)
    add(7,'Coffee House','Food',now?1220:560+i*30)
    add(9,'Running shoes','Shopping',now?3500:2780+i*120)
    add(10,'Fuel','Transport',now?2720:1690+i*90)
    add(11,'Grocery run','Food',now?2800:3100+i*30)
    add(end-5,'Avenue Cafe','Food',850)
    add(end-4,'Netflix','Entertainment',649)
    add(end-3,'Amazon India','Shopping',2499)
    add(end-2,'Uber ride','Transport',385)
    add(end-1,'Freelance project','Freelance',12500,'income')
    add(end,'Swiggy','Food',588)
    const subtotal=data.transactions.filter(x=>x.date.startsWith(m)&&x.type==='expense').reduce((a,x)=>a+x.amount/100,0)
    const rest=outgoing[i]-subtotal
    if(rest>0) add(8,'Weekend outing','Entertainment',rest)
  })
  data.budgets=[['Food',11000],['Shopping',8500],['Transport',8000],['Bills',5000],['Entertainment',3000]].map(([category,amount])=>({id:uuid(),category,amount:amount*100,period:'monthly'}))
  data.goals=[['Emergency fund','Emergency',200000,136000,7],['Trip to Japan','Travel',150000,49000,12],['New laptop','Electronics',90000,75600,3]].map(([name,category,target,current,offset])=>({id:uuid(),name,category,target:target*100,current:current*100,deadline:dateIn(shiftMonth(period,offset),10)}))
  data.bills=[['Internet plan',999,2],['Music subscription',119,6],['Car EMI',12265.22,9],['Electricity bill',2360,14]].map(([name,amount,offset])=>{
    const due=shiftDay(day,offset)
    return {id:uuid(),name,amount:Math.round(amount*100),due,anchor:+due.slice(8),frequency:'monthly',category:name==='Car EMI'?'Loan':'Bills'}
  })
  data.investments=[['Index fund','Mutual funds',90000,106500],['Bank deposit','Fixed deposit',50000,52400],['Gold ETF','Gold',30000,28680]].map(([name,type,amount,value],i)=>({id:uuid(),name,type,amount:amount*100,value:value*100,date:dateIn(months[i],10)}))
  data.loans=[{id:uuid(),name:'Car loan',type:'Vehicle',amount:50000000,rate:8.25,months:48,paid:9808000,start:dateIn(months[4],1)}]
  data.groups=[{id:uuid(),name:'Goa weekend',members:['You','Kabir','Meera'],amount:3000000}]
  data.splits=[{id:uuid(),group:data.groups[0].id,payer:'You',name:'Hotel booking',date:day,settled:false,amount:1200000},{id:uuid(),group:data.groups[0].id,payer:'Meera',name:'Airport taxi',date:day,settled:false,amount:180000}]
  return data
}
