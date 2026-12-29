// Server-only transport. The Identity backend owns all PostgreSQL access and vault encryption.
// No pg, connection string, DB credentials, vault encryption key or direct database fallback here.
export const SESSION_MAX=604800;
export const ACCESS_MAX=900;
const endpoint='https://ysuper-be-dev.onrender.com/identity/web-vault/v1/';
const b64=/^[A-Za-z0-9_-]+$/;
const key32=v=>typeof v==='string'&&b64.test(v)&&Buffer.from(v,'base64url').length===32&&Buffer.from(v,'base64url').toString('base64url')===v;
const fail=()=>{throw Error('Web vault operation rejected');};
const allowed=new Set(['begin','claim','cancel','complete','status','refresh-claim','refresh-complete','refresh-abort','logout']);
const states=new Set(['active','signed_out','refreshing','refresh_due','login_pending','logout_required','local_logout_only','revocation_required','refreshed','unavailable','claimed']);
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function createRemoteVault({serviceKey,fetcher=globalThis.fetch}) {
  if(!key32(serviceKey)||typeof fetcher!=='function')fail();
  async function call(action,payload) {
    if(!allowed.has(action)||!obj(payload))fail();
    const body=JSON.stringify(payload);if(Buffer.byteLength(body)>32768)fail();
    const response=await fetcher(endpoint+action,{method:'POST',headers:{
      Authorization:'YSuper-Web-Bff '+serviceKey,'Content-Type':'application/json',Accept:'application/json'
    },body,cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(10000)});
    if(!response.ok||!response.body||!response.headers.get('content-type')?.toLowerCase().includes('application/json'))fail();
    const reader=response.body.getReader();let size=0;const parts=[];
    try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536)fail();parts.push(Buffer.from(value));}}
    finally{await reader.cancel().catch(()=>{});}
    const result=JSON.parse(Buffer.concat(parts).toString('utf8'));if(!obj(result))fail();return result;
  }
  async function statusCall(action,payload) {
    const result=await call(action,payload);if(!states.has(result.status))fail();return result;
  }
  const boolean=async(action,payload)=>{const r=await call(action,payload);if(typeof r.ok!=='boolean')fail();return r.ok;};
  return {
    begin:(browser,state)=>boolean('begin',{browser,state}),
    claim:(browser,state)=>boolean('claim',{browser,state}),
    cancel:(browser,state)=>boolean('cancel',{browser,state}),
    async complete(browser,state,material,accessSeconds,proof) {
      const {value}=await call('complete',{browser,state,material,accessSeconds,proof});
      if(value===null)return null;
      if(!obj(value)||!key32(value.handle)||!Number.isInteger(value.ttl)||value.ttl<1||value.ttl>SESSION_MAX)fail();
      return value;
    },
    browserStatus:(browser,handle)=>statusCall('status',{browser,handle}),
    logoutBrowser:(browser,expectedHandle)=>statusCall('logout',{browser,handle:expectedHandle??null}),
    async refresh(handle,exchange,browser) {
      if(!key32(handle)||!key32(browser))return {status:'signed_out'};
      const claimed=await statusCall('refresh-claim',{browser,handle});
      if(claimed.status!=='claimed')return {status:claimed.status};
      if(typeof claimed.lease!=='string'||!obj(claimed.material))fail();
      const payload={browser,handle,lease:claimed.lease};
      try{
        const answer=await exchange(claimed.material);
        return await statusCall('refresh-complete',{...payload,material:answer.material,accessSeconds:answer.accessSeconds});
      }catch{
        try{await statusCall('refresh-abort',payload);}catch{return {status:'unavailable'};}
        return {status:'signed_out'};
      }
    }
  };
}
