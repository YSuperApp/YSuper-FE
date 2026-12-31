import assert from 'node:assert/strict';
import {test} from 'node:test';
import {notificationAction,notificationInput,notificationPage} from '../server/notifications.mjs';
const id='c5f1e0fb-bf10-44b9-b208-951501d55111';
const request=body=>new Request('https://ysuper-fe-dev.vercel.app/api/auth?action=notification-list',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
test('fixed actions and exact whitelist',async()=>{
 assert.equal(notificationAction('?action=notification-list'),'list');
 assert.equal(notificationAction('?action=notification-list&subject=x'),null);
 assert.deepEqual(await notificationInput(request({after:null}),'list'),{after:null});
 assert.equal(await notificationInput(request({after:null,subject:id}),'list'),null);
 assert.deepEqual(await notificationInput(request({id}),'read'),{id});
 assert.equal(await notificationInput(request({id:'bad'}),'read'),null);
 assert.deepEqual(await notificationInput(request({tripUpdatesEnabled:false}),'preferences'),{tripUpdatesEnabled:false});
 assert.equal(await notificationInput(request({tripUpdatesEnabled:'false'}),'preferences'),null);
 assert.equal(await notificationInput(request({id:'x'.repeat(800)}),'read'),null);
});
test('minimal response projection refuses untrusted upstream content, duplicate and malformed cursor',()=>{
 const item={id,type:'trip.completed',occurredAt:'2026-12-31T00:00:00Z',read:false};
 const page={items:[item],nextCursor:null,unread:1,tripUpdatesEnabled:true};
 assert.deepEqual(notificationPage(page),page);
 assert.equal(notificationPage({...page,subject:id}),null);
 assert.equal(notificationPage({...page,items:[{...item,body:'unsafe'}]}),null);
 assert.equal(notificationPage({...page,items:[item,item]}),null);
 assert.equal(notificationPage({...page,nextCursor:id}),null);
 assert.equal(notificationPage({...page,unread:-1}),null);
 assert.equal(notificationPage({...page,items:[{...item,occurredAt:'invalid'}]}),null);
});

import { randomBytes } from 'node:crypto';
import { makeBff, FE_ORIGIN, ISSUER } from '../server/identity-bff.mjs';
test('notification BFF verifies same-origin, active bound owner before/after request and never leaks token',async()=>{
 const env={YSUPER_BFF_ENABLED:'true',YSUPER_NOTIFICATIONS_ENABLED:'true',
   YSUPER_BFF_COOKIE_KEY:randomBytes(32).toString('base64url'),YSUPER_BFF_SERVICE_KEY:randomBytes(32).toString('base64url')};
 const browser=randomBytes(32).toString('base64url'),session=randomBytes(32).toString('base64url');
 const sub='c74841ac-c2d4-4d70-ad59-833ea564bcde',sid='bad41e90-040d-4401-88af-a17e8ded0155';
 const access='fixture-access-only';let active=true,changed=false,upstreamCount=0,invalid=false;
 const vault={browserStatus:async(b,h)=>active&&b===browser&&h===session?{status:'active',material:{sub,sid,access}}:{status:'signed_out'}};
 const page={items:[{id,type:'trip.completed',occurredAt:'2026-12-31T00:00:00Z',read:false}],nextCursor:null,unread:1,tripUpdatesEnabled:true};
 const fetcher=async(url,opts)=>{
   upstreamCount++;assert.equal(opts.headers.Authorization,'Bearer '+access);assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');
   if(url===ISSUER+'api/v1/me')return Response.json({subject:sub,session:sid,displayName:'Test',version:id});
   assert.equal(url,ISSUER+'api/v1/me/notifications/list');assert.deepEqual(JSON.parse(opts.body),{after:null});
   if(changed)active=false;
   return Response.json(invalid?{...page,access}:page);
 };
 const bff=makeBff({env,fetcher,vault});const send=(body={after:null},origin=FE_ORIGIN)=>new Request(FE_ORIGIN+'/api/auth?action=notification-list',{method:'POST',
  headers:{origin,'x-ysuper-bff':'1','content-type':'application/json',cookie:'__Host-ysuper-web-browser='+browser+'; __Host-ysuper-web-session='+session},body:JSON.stringify(body)});
 assert.equal((await bff.auth(send({after:null,subject:sub}))).status,400);
 assert.equal((await bff.auth(send({after:null},'https://foreign.invalid'))).status,400);
 assert.equal(upstreamCount,0);
 let ok=await bff.auth(send());assert.equal(ok.status,200);assert.equal(ok.headers.get('cache-control'),'no-store');assert.deepEqual(await ok.json(),page);
 invalid=true;assert.equal((await bff.auth(send())).status,503);invalid=false;
 changed=true;assert.equal((await bff.auth(send())).status,401);changed=false;
 const count=upstreamCount;assert.equal((await bff.auth(send())).status,401);assert.equal(upstreamCount,count);
 const off=makeBff({env:{...env,YSUPER_NOTIFICATIONS_ENABLED:'false'},fetcher,vault});
 assert.equal((await off.auth(send())).status,404);
});
