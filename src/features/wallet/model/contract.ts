// Candidate read contract only; no endpoint, provider, fake balance or payment command.
export type TransactionStatus='pending'|'unknown'|'paid'|'failed'|'cancelled'|'partial_refund'|'refunded';
export type WalletTransaction=Readonly<{id:string; amountVnd:number; refundedVnd:number; status:TransactionStatus; occurredAt:string}>;
export type WalletSnapshot=Readonly<{currency:'VND'; balanceVnd:number; transactions:WalletTransaction[]; nextCursor:string|null}>;
export type WalletState={kind:'disabled'|'signed_out'|'loading'|'unavailable'}|{kind:'ready';data:WalletSnapshot};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=(v:unknown):v is string=>typeof v==='string'&&uuid.test(v)&&v!=='00000000-0000-0000-0000-000000000000';
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const statuses=new Set<TransactionStatus>(['pending','unknown','paid','failed','cancelled','partial_refund','refunded']);
export function decodeWallet(v:unknown):WalletSnapshot|null{
 if(!obj(v)||Object.keys(v).sort().join(',')!=='balanceVnd,currency,nextCursor,transactions'||
    v.currency!=='VND'||!integer(v.balanceVnd)||!Array.isArray(v.transactions)||v.transactions.length>20||
    !(v.nextCursor===null||id(v.nextCursor)))return null;
 const transactions:WalletTransaction[]=[];
 for(const x of v.transactions){
  if(!obj(x)||Object.keys(x).sort().join(',')!=='amountVnd,id,occurredAt,refundedVnd,status'||
   !id(x.id)||!integer(x.amountVnd)||x.amountVnd===0||!integer(x.refundedVnd)||x.refundedVnd>x.amountVnd||
   typeof x.status!=='string'||!statuses.has(x.status as TransactionStatus)||
   typeof x.occurredAt!=='string'||x.occurredAt.length>40||!/^\d{4}-\d{2}-\d{2}T/.test(x.occurredAt)||!Number.isFinite(Date.parse(x.occurredAt)))return null;
  const status=x.status as TransactionStatus;
  if(status==='partial_refund'?(x.refundedVnd===0||x.refundedVnd===x.amountVnd):
     status==='refunded'?x.refundedVnd!==x.amountVnd:x.refundedVnd!==0)return null;
  transactions.push({id:x.id,amountVnd:x.amountVnd,refundedVnd:x.refundedVnd,status,occurredAt:x.occurredAt});
 }
 if(new Set(transactions.map(t=>t.id.toLowerCase())).size!==transactions.length||
    v.nextCursor!==null&&(transactions.length!==20||transactions.at(-1)?.id!==v.nextCursor))return null;
 return {currency:'VND',balanceVnd:v.balanceVnd,transactions,nextCursor:v.nextCursor};
}
export const formatVnd=(n:number)=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND',maximumFractionDigits:0}).format(n);
export const statusLabel:Readonly<Record<TransactionStatus,string>>={pending:'Đang chờ',unknown:'Đang đối soát',paid:'Đã thanh toán',failed:'Thất bại',cancelled:'Đã hủy',partial_refund:'Hoàn tiền một phần',refunded:'Đã hoàn tiền'};
