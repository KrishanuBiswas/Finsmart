const prefix='finsmart:'+self.registration.scope+':'
const cache=prefix+'__VERSION__'
const paths=new Set(__ASSETS__.map(name=>new URL(name,self.registration.scope).href))
const home=new URL('index.html',self.registration.scope).href
self.addEventListener('install',event=>event.waitUntil(caches.open(cache).then(store=>store.addAll([...paths]))))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const names=await caches.keys()
  await Promise.all(names.filter(name=>name.startsWith(prefix)&&name!==cache).map(name=>caches.delete(name)))
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const url=new URL(event.request.url)
  url.search=''
  url.hash=''
  const key=url.href===self.registration.scope?home:url.href
  if(!paths.has(key))return
  event.respondWith(caches.open(cache).then(async store=>(await store.match(key))||fetch(event.request)))
})
