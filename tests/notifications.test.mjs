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
