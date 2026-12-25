import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseOfficialResult} from './official_result_fallback.mjs';
import {checkedOutcome} from './prospective_input.mjs';
const html=fs.readFileSync(new URL('./fixtures/official-result-20261003-23-1.html',import.meta.url),'utf8'),request={date:'20261003',stadium:23,race:1};
const r=parseOfficialResult(html,request);assert.deepEqual(checkedOutcome(r),{eligible:true,combo:'2-1-4',amount:3480,winner:'2'});
for (const trifecta of [
  [{combination:'2-4-1',amount:3480}],
  [{combination:'2-1-4',amount:0}],
  [{combination:'2-1-4',amount:3480},{combination:'2-4-1',amount:6200}],
]) {
  const rejected=checkedOutcome({boats:r.boats,payouts:{trifecta}});
  assert.equal(rejected.eligible,false);
  assert.equal(rejected.pending,true,'Rejected ordinary result must reach the official fallback');
  assert.equal(rejected.exclude,undefined);
}
assert.throws(()=>parseOfficialResult(html,{...request,race:2}),/identity/);
assert.throws(()=>parseOfficialResult(html,{...request,date:'20261002'}),/identity/);
assert.throws(()=>parseOfficialResult(html.replace('返還','不明'),request),/incomplete_tables/);
assert.throws(()=>parseOfficialResult(html.replace('１</td>','不明</td>'),request),/unknown_finish/);
assert.throws(()=>parseOfficialResult(html.replace('&yen;3,480','&yen;---'),request),/invalid_payout/);
const special=parseOfficialResult(html.replace('６</td>','F</td>'),request);assert.equal(checkedOutcome(special).exclude,true);
assert.equal(checkedOutcome({boats:Array.from({length:6},()=>({racer_place_number:null})),payouts:{trifecta:[]}}).pending,true);
const refunded=parseOfficialResult(html.replace('<th>返還</th>', '<th>返還</th>').replace('<div class="numberSet1_row">\n                                   </div>', '<div class="numberSet1_row"><span class="numberSet1_number is-type6">6</span></div>'),request);assert.deepEqual(refunded.refund_boats,[6]);assert.equal(checkedOutcome(refunded).exclude,true);
assert.throws(()=>parseOfficialResult(html.replace('６</td>','５</td>'),request),/finish_payout_mismatch/);
assert.throws(()=>parseOfficialResult(html.replace('<th>返還</th>','<th>返還</th>').replace('<div class="numberSet1_row">\n                                   </div>','<div class="numberSet1_row">6</div>'),request),/unknown_refund_content/);
const nonEstablishedHtml=fs.readFileSync(new URL('./fixtures/official-result-20261008-14-5.html',import.meta.url),'utf8');
const nonEstablishedRequest={date:'20261008',stadium:14,race:5};
const nonEstablished=parseOfficialResult(nonEstablishedHtml,nonEstablishedRequest);
assert.deepEqual(nonEstablished.trifecta_status,{status:'non_established',label:'不成立',refund_per_100_yen:100});
assert.deepEqual(nonEstablished.payouts.trifecta,[]);
assert.equal(checkedOutcome(nonEstablished).exclude,true);
assert.equal(checkedOutcome(nonEstablished).confirmed,true);
assert.throws(()=>parseOfficialResult(nonEstablishedHtml,{...nonEstablishedRequest,race:6}),/identity/);
assert.throws(()=>parseOfficialResult(nonEstablishedHtml.replace('&yen;100','&yen;0'),nonEstablishedRequest),/invalid_non_established/);
assert.throws(()=>parseOfficialResult(nonEstablishedHtml.replace('不成立','不明'),nonEstablishedRequest),/invalid_payout/);
assert.throws(()=>parseOfficialResult(nonEstablishedHtml.replace('不成立',''),nonEstablishedRequest),/invalid_payout/);
assert.throws(()=>parseOfficialResult(nonEstablishedHtml.replace('不成立','特払'),nonEstablishedRequest),/invalid_payout/);
const {snapshot,evaluate}=await import('./repaired_expert_shadow.mjs');
const {health}=await import('./exhibition_health.mjs');
const record=snapshot({race:{date:'20261008',closed_at:'2026-10-08 10:27:00'},rows:[1,2,3,4,5,6].map(k=>({k:String(k),p:[.2,.2,.2]})),expert:{version:2,weights:{},active:'normal'},date:'20261008',stadium:14,number:5,now:new Date('2026-10-08T01:20:00Z'),makeBets:()=>['1-2-3','1-2-4','1-2-5','1-2-6','1-3-2','1-3-4'].map(combo=>({combo}))});
const previous=structuredClone(record),before=evaluate({record});
record.excluded={reason:checkedOutcome(nonEstablished).reason,confirmed:true};record.outcome={excluded:true};
const after=evaluate({record});assert.equal(after.pending,0);assert.equal(after.excluded,1);
assert.deepEqual(after.arms,before.arms);
for(const [key,value] of Object.entries(previous))assert.deepEqual(record[key],value);
assert.equal(health({record},{now:new Date('2026-10-10T00:00:00Z')}).overdue_results.length,0);
console.log('official fallback parser gates passed: normal, refund, non-established trifecta, malformed evidence, preserved snapshots and excluded ROI');
