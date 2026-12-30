import {HOST} from '../server/miniapp-ymo.mjs';
export default {fetch:async request=>{
 const u=new URL(request.url),headers={'Content-Type':'application/json','Cache-Control':'no-store'};
 const respond=enabled=>new Response(JSON.stringify({enabled}),{headers});
 if(request.method!=='GET'||u.origin!==HOST||u.pathname!=='/api/miniapp-ymo-availability'||u.search||process.env.YSUPER_MINIAPP_YMO_ENABLED!=='true')return respond(false);
 try{const r=await fetch('https://ysuper-be-dev.onrender.com/api/mini-apps',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});if(!r.ok)return respond(false);const text=await r.text();if(text.length>8192)return respond(false);const catalog=JSON.parse(text);return respond(Array.isArray(catalog)&&catalog.filter(x=>x?.slug==='ymo'&&x.enabled===true).length===1);}catch{return respond(false);}
}};
