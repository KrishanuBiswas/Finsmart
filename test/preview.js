import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true})
const page=await browser.newPage()
page.on('pageerror',e=>console.log('Error',e.message))
page.on('console',m=>console.log(m.type(),m.text().slice(0,300)))
await mkdir('test-results',{recursive:true})
for(const arg of process.argv.slice(2)){
  const [width,height,route='overview',action]=arg.split('-')
  await page.goto('about:blank')
  await page.setViewportSize({width:+width,height:+height})
  await page.goto(pathToFileURL(resolve('Finsmart.html')).href+'#'+route)
  if(action)await page.locator(`[data-action="${action}"]`).first().click({timeout:3000})
  await page.evaluate(()=>document.fonts.ready)
  console.log(arg,await page.evaluate(()=>[document.title,document.documentElement.scrollWidth,document.body.scrollHeight]))
  await page.screenshot({path:`test-results/${arg}.png`,fullPage:true})
}
await browser.close()
