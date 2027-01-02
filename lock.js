const statusLine=document.querySelector('small')
let openedIV
async function checkVersion(){
 if(!openedIV||!navigator.onLine||document.hidden)return
 try{
  const box=await (await fetch('./plan.json',{cache:'no-store'})).json()
  if(!box.iv||box.iv===openedIV||document.getElementById('newVersion'))return
  const b=document.createElement('button')
  b.id='newVersion';b.textContent='Доступно обновление · Сохранить и перезайти'
  b.style.cssText='position:fixed;bottom:8px;left:5%;width:90%;max-width:440px;box-shadow:0 4px 20px #49273a44'
  b.onclick=()=>window.vault.lock()
  document.body.append(b)
 }catch{}
}
if(navigator.serviceWorker){
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready)
 .then(()=>statusLine.textContent='Готово к работе без сети')
 .catch(()=>statusLine.textContent='Не удалось сохранить приложение для работы без сети')
 navigator.serviceWorker.addEventListener('controllerchange',checkVersion)
}else statusLine.textContent='Автономный режим недоступен'
document.addEventListener('visibilitychange',checkVersion)
window.addEventListener('online',checkVersion)
const enc=new TextEncoder(),dec=new TextDecoder()
function bytes(s){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s)
 const raw=atob(s),out=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i)
 return out
}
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
 const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(box.iv),additionalData:enc.encode(kind)},key,bytes(box.data)))
 if(kind==='plan'&&plain[0]===31&&plain[1]===139){
  if(!window.DecompressionStream)throw new Error('unsupported')
  return new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
 }
 return dec.decode(plain)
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
  const box=typeof bundledPlan!=='undefined'?bundledPlan:await (await fetch('./plan.json',{cache:'no-store'})).json()
  error='Проверь пароль. Если он верный, обнови страницу.'
  const key=await derive(input.value.trim(),box.salt)
  const html=await openBox(key,box,'plan')
  input.value=''
  const prefix='m27:'+box.salt+':'
  const state=new Map()
  let available=true,queue=Promise.resolve(),pending=0
  const frame=document.createElement('iframe')
  frame.title='Мандаларт'
  const saved=text=>{const el=frame.contentDocument?.getElementById('saved');if(el)el.textContent=text}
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
    pending++
    saved('Сохраняю…')
    queue=queue.then(async()=>{
     if(!available||state.get(k)!==v)return
     if(k==='mandalart-2027-stage2'&&localStorage.getItem(prefix+k)!==raw)throw Error('conflict')
     const blob=await seal(key,v,'state')
     if(state.get(k)!==v)return
     const next=JSON.stringify(blob)
     if(k==='mandalart-2027-stage2'&&localStorage.getItem(prefix+k)!==raw)throw Error('conflict')
     localStorage.setItem(prefix+k,next)
     if(k==='mandalart-2027-stage2')raw=next
    }).catch(fail).finally(()=>{
     if(!--pending&&available)saved('Отметки сохранены на устройстве')
    })
   },
   async pack(data){return {format:'m27-v1',...await seal(key,JSON.stringify(data),'backup')}},
   async unpack(d){return d?.format==='m27-v1'?JSON.parse(await openBox(key,d,'backup')):d},
   async lock(){
    while(pending)await queue
    if(available||confirm('Изменения могут потеряться. Закрыть без сохранения?'))location.reload()
   }
  }
  document.querySelector('main').remove()
  frame.srcdoc=html
  document.body.append(frame)
  openedIV=box.iv
  setInterval(checkVersion,15*60*1000)
 }catch(e){message.textContent=e.message==='unsupported'?'Для открытия плана обнови браузер.':error;btn.disabled=false}
}
