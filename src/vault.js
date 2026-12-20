import {ensure} from './model.js'
import {validate} from './records.js'

export const STORAGE_KEY='finsmart.v2.vault'
const encode=bytes=>{
  let str=''
  for(let i=0;i<bytes.length;i+=16384) str+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(str)
}
const decode=str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0))
const random=n=>crypto.getRandomValues(new Uint8Array(n))
const utf8=new TextEncoder()
const context=utf8.encode('finsmart-vault-v2')
export async function session(password,salt=encode(random(16))) {
  ensure(globalThis.crypto?.subtle,'Open Finsmart over HTTPS or localhost to use a personal workspace.')
  ensure(typeof salt==='string'&&salt.length===24&&decode(salt).length===16,'Invalid backup salt.')
  const material=await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveKey'])
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:decode(salt)},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  return {key,salt}
}
export async function seal(data,access) {
  const iv=random(12)
  const payload=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context},access.key,utf8.encode(JSON.stringify(validate(data))))
  return JSON.stringify({format:'finsmart-v2',salt:access.salt,iv:encode(iv),payload:encode(new Uint8Array(payload))})
}
export async function unseal(raw,password) {
  let data,access
  try {
    const doc=JSON.parse(raw)
    ensure(doc.format==='finsmart-v2'&&typeof doc.payload==='string'&&doc.iv.length===16,'Invalid backup.')
    access=await session(password,doc.salt)
    const result=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(doc.iv),additionalData:context},access.key,decode(doc.payload))
    data=JSON.parse(new TextDecoder().decode(result))
  } catch {
    throw new Error('Could not unlock. Check the password and make sure this is an intact Finsmart backup.')
  }
  return {data:validate(data),access}
}
export function readVault() {
  try { return localStorage.getItem(STORAGE_KEY) }
  catch { throw new Error('Browser storage is blocked. Allow site data to use a personal workspace.') }
}
export async function writeVault(expected,raw) {
  const save=()=>{
    ensure(readVault()===expected,'Data changed in another tab. Reload to use the latest version.')
    try {
      if(raw===null) localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY,raw)
    } catch { throw new Error('Could not save. Check storage permissions or free up browser space. Your previous data is unchanged.') }
  }
  if(navigator.locks) return navigator.locks.request(STORAGE_KEY,save)
  return save()
}
