'use strict';
const form=document.getElementById('form'), password=document.getElementById('password'), submit=document.getElementById('submit'), status=document.getElementById('status'), login=document.getElementById('login'), viewer=document.getElementById('viewer'), frame=document.getElementById('site');
let files=null, token=null, worker=null;
function workerRequest(w,message){return new Promise((resolve,reject)=>{const channel=new MessageChannel(),timer=setTimeout(()=>reject(new Error('Le navigateur n’a pas répondu.')),15000);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();e.data?.ok?resolve():reject(new Error('Accès indisponible.'));};w.postMessage(message,[channel.port2]);});}
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='recover'&&e.data.token===token&&files&&e.ports[0])e.ports[0].postMessage({files});});
async function openArchive(code){
 if(!crypto.subtle||!navigator.serviceWorker||!window.DecompressionStream)throw new Error('Utilisez Chrome, Edge, Firefox ou Safari récent, via HTTPS.');
 const response=await fetch('archive.enc',{cache:'no-store'});if(!response.ok)throw new Error('Impossible de charger la chronique.');
 const data=new Uint8Array(await response.arrayBuffer()), salt=data.slice(0,16), iv=data.slice(16,28);
 const keyMaterial=await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},keyMaterial,{name:'AES-GCM',length:256},false,['decrypt']);
 let decoded;try{decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,data.slice(28));}catch{throw new Error('Code incorrect.');}
 const raw=await new Response(new Blob([decoded]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 return JSON.parse(raw);
}
form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;status.textContent='Ouverture de la chronique…';const code=password.value;password.value='';
 try{files=await openArchive(code);if(!files['index.html'])throw new Error('Archive invalide.');
  await navigator.serviceWorker.register('sw.js',{scope:'./'});const reg=await navigator.serviceWorker.ready;worker=reg.active;token=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  await workerRequest(worker,{type:'mount',token,files});frame.src='./view/'+token+'/index.html';login.hidden=true;viewer.hidden=false;status.textContent='';
 }catch(err){files=null;token=null;status.textContent=err.message||'Impossible d’ouvrir la chronique.';password.focus();}finally{submit.disabled=false;}
});
document.getElementById('lock').addEventListener('click',async()=>{const old=token;token=null;files=null;frame.src='about:blank';viewer.hidden=true;login.hidden=false;password.focus();if(worker&&old){try{await workerRequest(worker,{type:'unmount',token:old});}catch{}}});
window.addEventListener('pagehide',()=>{if(token&&worker)worker.postMessage({type:'unmount',token});});
