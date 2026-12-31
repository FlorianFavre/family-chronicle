'use strict';
const mounts=new Map(), prefix=new URL(self.registration.scope).pathname+'view/';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{const m=e.data||{};if(!/^[a-f0-9]{32}$/.test(m.token||''))return;
 if(m.type==='mount'&&m.files&&e.source?.id){mounts.set(m.token,{files:m.files,owner:e.source.id});e.ports[0]?.postMessage({ok:true});}
 if(m.type==='unmount'&&mounts.get(m.token)?.owner===e.source?.id){mounts.delete(m.token);e.ports[0]?.postMessage({ok:true});}
});
async function recover(token){
 const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 const answers=await Promise.all(clients.filter(c=>{const u=new URL(c.url);return u.pathname===new URL(self.registration.scope).pathname||u.pathname===new URL(self.registration.scope).pathname+'index.html';}).map(c=>new Promise(resolve=>{const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();resolve(null);},500);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data?.files?{files:e.data.files,owner:c.id}:null);};c.postMessage({type:'recover',token},[ch.port2]);})));
 const found=answers.find(Boolean);if(found)mounts.set(token,found);return found;
}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==self.location.origin||!u.pathname.startsWith(prefix))return;
 e.respondWith((async()=>{const rest=u.pathname.slice(prefix.length),slash=rest.indexOf('/');if(slash<0)return new Response('Accès refusé',{status:403});
 const token=rest.slice(0,slash);if(!/^[a-f0-9]{32}$/.test(token))return new Response('Accès refusé',{status:403});
 let data=mounts.get(token)||await recover(token);if(data&&!await self.clients.get(data.owner)){mounts.delete(token);data=null;}
 if(!data)return new Response('Accès verrouillé. Revenez à la page d’accueil.',{status:403,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
 let path;try{path=decodeURIComponent(rest.slice(slash+1))||'index.html';}catch{return new Response('Not found',{status:404});}
 const entry=Object.hasOwn(data.files,path)?data.files[path]:null;if(!entry)return new Response('Not found',{status:404});
 const bytes=Uint8Array.from(atob(entry[1]),c=>c.charCodeAt(0));
 return new Response(bytes,{headers:{'Content-Type':entry[0],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
 })());
});
