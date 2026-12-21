import {build,transform} from 'esbuild'
import {createRequire} from 'node:module'
import {readFile,writeFile,mkdir,cp,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {landscape} from './landscape.js'

const lucide=createRequire(import.meta.url)('lucide')
const digest=s=>createHash('sha256').update(s).digest('base64')
const svgURL=s=>'data:image/svg+xml;base64,'+Buffer.from(s).toString('base64')
const mark=svgURL(await readFile('public/mark.svg'))
const font=(await readFile('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2')).toString('base64')
const licenses=(await Promise.all(['lucide','@fontsource-variable/dm-sans'].map(f=>readFile(`node_modules/${f}/LICENSE`,'utf8')))).join('\n\n')
const names=new Set(['X','Circle'])
for(const file of await readdir('src')){
  if(!file.endsWith('.js')) continue
  const code=await readFile('src/'+file,'utf8')
  for(const [,name] of code.matchAll(/'([A-Z][a-zA-Z0-9]+)'/g)) if(Array.isArray(lucide[name]))names.add(name)
}
const icons=Object.fromEntries([...names].map(n=>[n,lucide[n].map(([tag,props])=>`<${tag} ${Object.entries(props).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`).join('')]))
const output=await build({entryPoints:['src/app.js'],bundle:true,minify:true,charset:'utf8',target:'es2022',write:false,define:{__ICONS__:JSON.stringify(icons)}})
const script=output.outputFiles[0].text.replaceAll('__MARK_URL__',mark)
const styles=await Promise.all(['style','components','planner','banking'].map(file=>readFile(`src/${file}.css`,'utf8')))
const css=(await transform(styles.join('\n').replace('__FONT__',font).replace('__ART__',svgURL(landscape())),{loader:'css',minify:true})).code
const policy=`default-src 'none'; script-src 'sha256-${digest(script)}'; style-src 'unsafe-inline'; font-src data:; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'`
const html=hosted=>`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#086853">
<meta name="referrer" content="no-referrer">
<meta name="description" content="Track spending in rupees, set budgets, plan goals and monitor loans with Finsmart. Try the interactive demo or create a personal workspace in your browser.">
<title>Finsmart · Personal finance</title>
<link rel="icon" href="${mark}">
${hosted?'<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icon-192.png">':''}
<style>${css}</style></head><body>
<a class="skip" href="#main">Skip to content</a>
<div id="app"><noscript>Enable JavaScript to use Finsmart.</noscript></div>
<dialog id="modal" aria-labelledby="modal-label"></dialog>
<div role="status" id="message"></div>
<section id="print"></section>
<script>${script}</script>
<!--${licenses.replaceAll('--','—')}-->
</body></html>`
await mkdir('dist',{recursive:true})
await cp('public','dist',{recursive:true})
// A redirect can cause a browser to request the conventional site icon.
const png=await readFile('public/icon-192.png')
const ico=Buffer.alloc(22)
ico.writeUInt16LE(1,2)
ico.writeUInt16LE(1,4)
ico[6]=ico[7]=192
ico.writeUInt16LE(1,10)
ico.writeUInt16LE(32,12)
ico.writeUInt32LE(png.length,14)
ico.writeUInt32LE(ico.length,18)
await writeFile('dist/favicon.ico',Buffer.concat([ico,png]))
await writeFile('Finsmart.html',html(false))
await writeFile('dist/index.html',html(true))
await writeFile('dist/NOTICE.txt',licenses)
const headers=`  Content-Security-Policy: ${policy}; frame-ancestors 'none'
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Cache-Control: no-cache`
await writeFile('dist/_headers','/'+ '*\n'+headers+'\n')
const aliases={premium:'overview',transactions:'transactions',budget:'budgets',analytics:'insights',insights:'insights',goals:'goals',loans:'loans',investments:'investments',rewards:'milestones',buddy:'groups',advanced:'calculators'}
for(const [path,r] of Object.entries(aliases)){
  await writeFile(`dist/${path}.html`,`<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="icon" href="./mark.svg"><title>Finsmart</title><meta http-equiv="refresh" content="0;url=./index.html#${r}"></head><body><a href="./index.html#${r}">Open Finsmart</a></body></html>`)
}
const worker=await readFile('scripts/worker.js','utf8')
const assets=['index.html','favicon.ico','mark.svg','icon-192.png','icon-512.png','manifest.webmanifest',...Object.keys(aliases).map(k=>k+'.html')]
const version=digest(worker+(await Promise.all(assets.map(async file=>digest(await readFile('dist/'+file))))).join('')).slice(0,16)
await writeFile('dist/sw.js',worker.replace('__VERSION__',version).replace('__ASSETS__',JSON.stringify(assets)))
console.log(`Built dist/ and Finsmart.html · ${Math.round(Buffer.byteLength(html(true))/1024)} KiB`)
