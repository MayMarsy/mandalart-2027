const statusLine=document.querySelector('small')
if(navigator.serviceWorker){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready)
 .then(()=>statusLine.textContent='Готово к работе без сети')
 .catch(()=>statusLine.textContent='Не удалось сохранить приложение для работы без сети')
}else statusLine.textContent='Автономный режим недоступен'
const enc=new TextEncoder(),dec=new TextDecoder()
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
function base(buffer){
 const a=new Uint8Array(buffer)
 let s=''
 for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192))
 return btoa(s)
}
async function derive(password,salt){
 const source=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes(salt),hash:'SHA-256',iterations:600000},source,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function openBox(key,box,kind){
 return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(box.iv),additionalData:enc.encode(kind)},key,bytes(box.data)))
}
async function seal(key,text,kind){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(kind)},key,enc.encode(text))
 return {iv:base(iv),data:base(data)}
}
document.querySelector('form').onsubmit=async e=>{
 e.preventDefault()
 const input=document.querySelector('input'),message=document.querySelector('p'),btn=document.querySelector('button')
 btn.disabled=true;message.textContent='Открываю…'
 let error='Не удалось загрузить план. Проверь подключение.'
 try{
  const box=await (await fetch('./plan.json')).json()
  error='Проверь пароль. Если он верный, обнови страницу.'
  const key=await derive(input.value.trim(),box.salt)
  const html=await openBox(key,box,'plan')
  input.value=''
  const prefix='m27:'+box.salt+':'
  const state=new Map()
  let available=true,queue=Promise.resolve()
  const frame=document.createElement('iframe')
  frame.title='Мандаларт'
  const fail=()=>{available=false;frame.contentWindow?.warn?.()}
  error='Не удалось открыть сохранённые отметки. Они оставлены без изменений.'
  let raw
  try{raw=localStorage.getItem(prefix+'mandalart-2027-stage2')}catch{available=false}
  if(raw)state.set('mandalart-2027-stage2',await openBox(key,JSON.parse(raw),'state'))
  window.vault={
   getItem:k=>state.get(k)??null,
   setItem(k,v){
    if(!available)throw Error()
    if(state.get(k)===v)return
    state.set(k,v)
    queue=queue.then(async()=>{
     const blob=await seal(key,v,'state')
     localStorage.setItem(prefix+k,JSON.stringify(blob))
    }).catch(fail)
   },
   async pack(data){return {format:'m27-v1',...await seal(key,JSON.stringify(data),'backup')}},
   async unpack(d){return d?.format==='m27-v1'?JSON.parse(await openBox(key,d,'backup')):d},
   async lock(){await queue;location.reload()}
  }
  document.querySelector('main').remove()
  frame.srcdoc=html
  document.body.append(frame)
 }catch{message.textContent=error;btn.disabled=false}
}
