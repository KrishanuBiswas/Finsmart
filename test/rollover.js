import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
const page=await browser.newPage({timezoneId:'Asia/Kolkata',viewport:{width:1366,height:850}})
page.setDefaultTimeout(4000)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const $=selector=>page.locator(selector)
const nav=async id=>{await $(`.nav-link[href="#${id}"]`).click()}
const click=selector=>$(selector).first().click()
const step=async (title,fn)=>{
  try{await fn();console.log(title,'OK')}catch(err){console.error(title,err.message.slice(0,350));errors.push(title)}
  if(await $('dialog').isVisible())await page.keyboard.press('Escape')
}
try{
  await page.clock.install({time:new Date('2026-12-31T23:58:00+05:30')})
  await page.goto(pathToFileURL(resolve('Finsmart.html')).href)
  await nav('transactions')
  await $('#search').fill('Swiggy')
  await page.clock.fastForward(135000)
  await step('Year rollover keeps search and follows the current month',async()=>{
    assert.equal(await $('#search').inputValue(),'Swiggy')
    assert.equal(await $('.calendar span').innerText(),'January 2027')
  })
  await step('New transaction defaults to local today after midnight',async()=>{
    await click('.toolbar [data-action=new]')
    assert.equal(await $('#modal [name=date]').inputValue(),'2027-01-01')
  })
  await step('Explicit historical month stays selected on next day',async()=>{
    await click('.calendar')
    await $('#year').selectOption('2026')
    await click('[data-id="2026-10"]')
    await page.clock.fastForward(86400000)
    assert.equal(await $('.calendar span').innerText(),'October 2026')
  })
  await step('Budget warning opens the period that generated it',async()=>{
    await nav('budgets')
    await click('.toolbar [data-action=new]')
    await $('#modal [name=category]').selectOption('Education')
    await $('#modal [name=amount]').fill('100')
    await click('#modal [type=submit]')
    await nav('transactions')
    await click('.toolbar [data-action=new]')
    await $('#modal [name=amount]').fill('125')
    await $('#modal [name=name]').fill('Tuition')
    await $('#modal [name=date]').fill('2027-01-02')
    await $('#modal [name=category]').selectOption('Education')
    await click('#modal [type=submit]')
    await click('.calendar')
    await $('#year').selectOption('2026')
    await click('[data-id="2026-10"]')
    await click('[data-action=alerts]')
    await click('.notice[href="#budgets"]')
    assert.equal(await $('.calendar span').innerText(),'January 2027')
    assert.match(await $('.detail').filter({hasText:'Education'}).innerText(),/₹25 over/)
  })
  await step('Multiple unpaid bills due within seven days include overdue repeats',async()=>{
    await nav('bills')
    const totals=()=>$('.metric strong').first().innerText()
    const before=Number((await totals()).replace(/[₹,]/g,''))
    await click('.toolbar [data-action=new]')
    await $('#modal [name=name]').fill('Water supply')
    await $('#modal [name=amount]').fill('150')
    await $('#modal [name=due]').fill('2026-11-03')
    await click('#modal [type=submit]')
    const after=Number((await totals()).replace(/[₹,]/g,''))
    assert.equal(after-before,450)
  })
  await step('New year report counts just the recorded January expense',async()=>{
    await nav('insights')
    assert.equal(await $('.calendar span').innerText(),'January 2027')
    assert.equal(await $('.metric strong').nth(1).innerText(),'₹125')
  })
  assert.deepEqual(errors,[])
} finally {await browser.close()}
