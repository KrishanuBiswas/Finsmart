// Run separately from the fast suite with node test/loan-sweep.js.
import assert from 'node:assert/strict'
import {loanQuote,loanSchedule} from '../src/model.js'
const principals=[1,5,99,100,1001,15001,100000,1000000,50000000,99999999999]
const rates=[0,0.01,0.1,1,3.25,7.5,8.25,12,30,65.99,100]
let count=0
for (const amount of principals) for (const rate of rates) for (let months=1;months<=600;months++) {
  const quote=loanQuote(amount,rate,months)
  const rows=loanSchedule({amount,rate,months})
  let balance=amount,paid=0,interest=0
  assert.equal(rows.length,months)
  for (const row of rows) {
    assert.ok(Number.isSafeInteger(row.principal)&&row.principal>=0)
    assert.ok(Number.isSafeInteger(row.interest)&&row.interest>=0)
    assert.equal(row.payment,row.principal+row.interest)
    assert.ok(Math.abs(row.payment-quote.emi)<=2)
    balance-=row.principal
    assert.equal(row.balance,balance)
    interest+=row.interest
    paid+=row.payment
  }
  assert.equal(balance,0)
  assert.equal(interest,quote.interest)
  assert.equal(paid,quote.total)
  count++
}
console.log(`${count} repayment schedules reconciled`)
