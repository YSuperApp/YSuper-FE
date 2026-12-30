// Non-secret, one-shot 2-minute return intent; no token/credential stored.
const START='https://ymo-fe-user.vercel.app/api/superapp/start',KEY='ysuper:return-ymo-dev';
export async function ymoAvailable(){try{const r=await fetch('/api/miniapp-ymo-availability',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6000)});return r.ok&&(await r.json())?.enabled===true;}catch{return false;}}
export function rememberYmo(){try{window.sessionStorage.setItem(KEY,String(Date.now()+120000));}catch{/* Safe no-resume. */}}
export function takeYmoIntent(){try{const raw=window.sessionStorage.getItem(KEY);window.sessionStorage.removeItem(KEY);const end=Number(raw);return Number.isFinite(end)&&end>Date.now()&&end<=Date.now()+120000;}catch{return false;}}
export async function launchYmo(){try{if(!await ymoAvailable())return false;const r=await fetch('/api/auth?action=miniapp-launch',{method:'POST',headers:{'X-YSuper-Bff':'1'},credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});if(!r.ok)return false;const v=await r.json();if(v?.next!==START)return false;window.location.assign(START);return true;}catch{return false;}}
