import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
const page=await browser.newPage()
const errors=new Set()
page.on('pageerror',e=>errors.add(e.message))
await page.addInitScript({path:resolve('node_modules/axe-core/axe.min.js')})
async function check(label) {
  const result=await page.evaluate(async()=>{
    const res=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})
    return res.violations.map(x=>[x.id,x.nodes.length,x.nodes[0].target,x.nodes[0].failureSummary])
  })
  for(const [id,count,where,details] of result) {
    const key=id+' '+where+' '+details
    if(!errors.has(key))console.log(label,count,key)
    errors.add(key)
  }
}
try{
  await page.goto(pathToFileURL(resolve('Finsmart.html')).href)
  const routes=await page.locator('.nav-link').evaluateAll(links=>links.map(x=>x.hash))
  assert.equal(routes.length,14)
  for(const width of [1366,1024,768,390,320]){
    await page.setViewportSize({width,height:768})
    for(const route of routes) {
      if(width<=930)await page.locator('[data-action=nav]').click()
      await page.locator(`.nav-link[href="${route}"]`).click()
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
      if(overflow)errors.add('Overflow '+width+route)
      if(width===1366||width===390) await check(width+route)
      if(await page.locator('.toolbar .primary').count()) {
        await page.locator('.toolbar .primary').click()
        if(await page.evaluate(()=>document.querySelector('dialog').scrollWidth>document.querySelector('dialog').clientWidth))errors.add('Dialog overflow '+width+route)
        if(width===390)await check(width+route+' form')
        await page.keyboard.press('Escape')
      }
    }
    console.log('Checked',width,'px')
  }
  await page.locator('[data-action=theme]').click()
  await check('dark settings')
  await page.locator('[data-action=nav]').click()
  await page.locator('.nav-link[href="#overview"]').click()
  await check('dark overview')
  await page.locator('.demo-label').click()
  await page.locator('[data-action=create]').click()
  await check('workspace setup')
  await page.keyboard.press('Escape')
  await page.locator('.spend-strip a').click()
  await check('dark spending plan')
  await page.locator('#purchase-check [name=price]').fill('400000')
  await check('shortfall')
  await page.locator('[data-action=nav]').click()
  await page.locator('.nav-link[href="#banks"]').click()
  for(const id of ['grove','tide']) {
    await page.locator(`[data-action="bank-connect"][data-id="${id}"]`).click()
    await check('connect '+id)
    await page.locator('#modal [type=submit]').click()
    await page.locator(`[data-action="bank-disconnect"][data-id="${id}"]`).waitFor({timeout:4000})
    await check('connected '+id)
  }
  await page.locator('.bank-entry').first().click()
  await check('bank category review')
  await page.keyboard.press('Escape')
  await page.locator('[data-action=bank-disconnect]').first().click()
  await check('disconnect')
  await page.keyboard.press('Escape')
  for(const width of [320,390,768,1024,1366]){
    await page.setViewportSize({width,height:768})
    const nav=async route=>{
      if(width<=930)await page.locator('[data-action=nav]').click()
      await page.locator(`.nav-link[href="${route}"]`).click()
    }
    if(width===390){
      await nav('#settings')
      await page.locator('[data-action=theme]').click()
    }
    for(const route of ['#banks','#overview','#transactions','#budgets','#spend','#insights','#settings']){
      await nav(route)
      if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))errors.add('Bank demo overflow '+width+route)
      if(width===1366||width===390)await check('bank demo '+width+route)
    }
  }
  console.log('Checked connected accounts and bank demo forms')
  assert.deepEqual([...errors],[])
}finally{await browser.close()}
