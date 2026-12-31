export type NotificationItem = Readonly<{ id: string; type: 'trip.completed'; occurredAt: string; read: boolean }>;
export type NotificationPage = Readonly<{ items: NotificationItem[]; nextCursor: string | null; unread: number; tripUpdatesEnabled: boolean }>;
export type Status = 'disabled' | 'session_required' | 'unavailable';
export class NotificationError extends Error { constructor(readonly kind: Status) { super(kind); } }
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId=(v: unknown): v is string => typeof v==='string'&&uuid.test(v)&&v!=='00000000-0000-0000-0000-000000000000';
const object=(v:unknown):v is Record<string,unknown> => v!==null&&typeof v==='object'&&!Array.isArray(v);
export function decodePage(v:unknown): NotificationPage {
  if(!object(v)||!Array.isArray(v.items)||v.items.length>20||(v.nextCursor!==null&&!isId(v.nextCursor))||
    typeof v.unread!=='number'||!Number.isSafeInteger(v.unread)||v.unread<0||typeof v.tripUpdatesEnabled!=='boolean')throw new NotificationError('unavailable');
  const items:NotificationItem[]=v.items.map(x=>{
    if(!object(x)||!isId(x.id)||x.type!=='trip.completed'||typeof x.occurredAt!=='string'||
      !Number.isFinite(Date.parse(x.occurredAt))||typeof x.read!=='boolean')throw new NotificationError('unavailable');
    return {id:x.id,type:'trip.completed',occurredAt:x.occurredAt,read:x.read};
  });
  if(new Set(items.map(x=>x.id.toLowerCase())).size!==items.length||
    (v.nextCursor!==null&&(items.length!==20||items[19].id!==v.nextCursor)))throw new NotificationError('unavailable');
  return {items,nextCursor:v.nextCursor,unread:v.unread,tripUpdatesEnabled:v.tripUpdatesEnabled};
}
type Action='list'|'read'|'preferences';
async function send(action:Action,body:object,signal:AbortSignal,fetcher:typeof fetch){
  const result=await fetcher('/api/auth?action=notification-'+action,{
    method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal,
    headers:{'Content-Type':'application/json','X-YSuper-BFF':'1'},body:JSON.stringify(body)
  });
  if(result.status===401||result.status===403)throw new NotificationError('session_required');
  if(result.status===404)throw new NotificationError('disabled');
  if(!result.ok)throw new NotificationError('unavailable');
  const data=await result.json() as unknown;
  return data;
}
export function createNotificationClient(fetcher:typeof fetch=fetch){
  return {
    async list(after:string|null,signal:AbortSignal){if(after!==null&&!isId(after))throw new NotificationError('unavailable');return decodePage(await send('list',{after},signal,fetcher));},
    async read(id:string,signal:AbortSignal){if(!isId(id))throw new NotificationError('unavailable');const result=await send('read',{id},signal,fetcher);if(!object(result)||result.status!=='updated')throw new NotificationError('unavailable');},
    async preference(tripUpdatesEnabled:boolean,signal:AbortSignal){const result=await send('preferences',{tripUpdatesEnabled},signal,fetcher);if(!object(result)||result.status!=='updated')throw new NotificationError('unavailable');}
  };
}
