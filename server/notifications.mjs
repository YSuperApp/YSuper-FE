// Strict, bounded server-only adapter. Fixed actions/fields; no arbitrary upstream paths.
const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId=v=>typeof v==='string'&&id.test(v)&&v!=='00000000-0000-0000-0000-000000000000';
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const fields=(v,names)=>object(v)&&Object.keys(v).sort().join(',')===names;
const actions=new Map([['?action=notification-list','list'],['?action=notification-read','read'],['?action=notification-preferences','preferences']]);
export const notificationAction=search=>actions.get(search)??null;
export async function notificationInput(request,action){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||!request.body)return null;
 const declared=request.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>512))return null;
 let reader,timer,done=false;
 try{
  reader=request.body.getReader();const chunks=[];let size=0;
  const deadline=new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000);});
  for(let i=0;i<16;i++){
   const part=await Promise.race([reader.read(),deadline]);if(!part)return null;
   if(part.done){done=true;break;}
   if(!(part.value instanceof Uint8Array)||(size+=part.value.byteLength)>512)return null;
   chunks.push(Buffer.from(part.value));
  }
  if(!done)return null;
  const v=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(action==='list'&&fields(v,'after')&&(v.after===null||validId(v.after)))return {after:v.after};
  if(action==='read'&&fields(v,'id')&&validId(v.id))return {id:v.id};
  if(action==='preferences'&&fields(v,'tripUpdatesEnabled')&&typeof v.tripUpdatesEnabled==='boolean')return {tripUpdatesEnabled:v.tripUpdatesEnabled};
  return null;
 }catch{return null;}finally{clearTimeout(timer);if(reader){if(!done)void reader.cancel().catch(()=>{});reader.releaseLock();}}
}
export function notificationPage(v){
 if(!fields(v,'items,nextCursor,tripUpdatesEnabled,unread')||!Array.isArray(v.items)||v.items.length>20||
  (v.nextCursor!==null&&!validId(v.nextCursor))||!Number.isSafeInteger(v.unread)||v.unread<0||typeof v.tripUpdatesEnabled!=='boolean')return null;
 const items=[];
 for(const x of v.items){
   if(!fields(x,'id,occurredAt,read,type')||!validId(x.id)||x.type!=='trip.completed'||
    typeof x.occurredAt!=='string'||x.occurredAt.length>40||!Number.isFinite(Date.parse(x.occurredAt))||typeof x.read!=='boolean')return null;
   items.push({id:x.id,type:x.type,occurredAt:x.occurredAt,read:x.read});
 }
 if(new Set(items.map(x=>x.id.toLowerCase())).size!==items.length||
   v.nextCursor!==null&&(items.length!==20||items.at(-1).id!==v.nextCursor))return null;
 return {items,nextCursor:v.nextCursor,unread:v.unread,tripUpdatesEnabled:v.tripUpdatesEnabled};
}
