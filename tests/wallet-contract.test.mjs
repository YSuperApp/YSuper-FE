import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decodeWallet,statusLabel,formatVnd} from '../src/features/wallet/model/contract.ts';
const tx={id:'1af4af04-a63d-430d-a0d9-cdbfd8affc80',amountVnd:12000,refundedVnd:0,status:'pending',occurredAt:'2026-12-31T00:00:00Z'};
const valid={currency:'VND',balanceVnd:23000,transactions:[tx],nextCursor:null};
test('real integer VND and pending/unknown, not falsely paid',()=>{assert.deepEqual(decodeWallet(valid),valid);assert.equal(statusLabel.unknown,'Đang đối soát');assert.match(formatVnd(12000),/12[.,\s]000/);});
test('reject fake values, unknown fields, unsafe integer, wrong currency',()=>{for(const value of [{...valid,balanceVnd:-1},{...valid,balanceVnd:1.5},{...valid,balanceVnd:Number.MAX_SAFE_INTEGER+1},{...valid,currency:'USD'},{...valid,owner:'private'},{...valid,transactions:[{...tx,token:'sensitive'}]}])assert.equal(decodeWallet(value),null);});
test('refund state invariant and duplicate or malformed cursor',()=>{for(const transactions of [[{...tx,status:'refunded',refundedVnd:100}],[{...tx,status:'partial_refund',refundedVnd:0}],[{...tx,status:'unknown',refundedVnd:10}],[tx,tx],[{...tx,occurredAt:'garbage'}]])assert.equal(decodeWallet({...valid,transactions}),null);
 assert.equal(decodeWallet({...valid,nextCursor:tx.id}),null);assert(decodeWallet({...valid,transactions:[{...tx,status:'partial_refund',refundedVnd:1000}]}));});
