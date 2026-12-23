import test from "node:test";
import assert from "node:assert/strict";
import {normalizeAlarm,isQuiet,hourlyPrices,tomorrowReady,evaluateAlarms} from "../src/alert-settings.js";
const H=3600000,Q=900000,ms=Date.parse;
const slots=(start,count,price=.1)=>Array.from({length:count},(_,i)=>({startMs:start+i*Q,price}));
const start=ms("2027-01-01T04:00:00Z");
const base={id:"x",enabled:1,mode:"total",supplier:"elforbundet",threshold:1,notice_hours:2};
test("old alarm is spot by default, full price requires DK2 and known supplier",()=>{
 assert.equal(normalizeAlarm({area:"DK2",threshold:.4,noticeHours:2}).mode,"spot");
 assert.throws(()=>normalizeAlarm({area:"DK1",mode:"total",supplier:"andel",threshold:1,noticeHours:2}));
 assert.throws(()=>normalizeAlarm({area:"DK2",mode:"total",supplier:"x",threshold:1,noticeHours:2}));
 assert.throws(()=>normalizeAlarm({area:"DK2",mode:"tomorrow",quietStart:"22:00",quietEnd:"22:00"}));
});
test("hour average uses four official values only",()=>{
 const data=slots(start,7);data[0].price=.5;const result=hourlyPrices(data);assert.equal(result.length,1);assert.equal(result[0].startMs,start);assert.ok(Math.abs(result[0].price-.2)<1e-12);
});
test("quiet spans midnight Copenhagen and excludes end",()=>{
 const a={quiet_start:"22:00",quiet_end:"07:00"};
 assert.equal(isQuiet(a,ms("2027-01-01T22:00Z")),true);
 assert.equal(isQuiet(a,ms("2027-01-02T06:00Z")),false);
});
test("total candidate uses supplier, tariff, lead and quiet",()=>{
 const data=slots(start,8);
 assert.equal(evaluateAlarms([base],data,start-3*H).length,0);
 const [x]=evaluateAlarms([base],data,start-H);assert.equal(x.mode,"total");assert.equal(x.endTime,new Date(start+2*H).toISOString());
 assert.ok(x.price>.1);assert.equal(evaluateAlarms([{...base,threshold:.3}],data,start-H).length,0);
 assert.equal(evaluateAlarms([{...base,quiet_start:"22:00",quiet_end:"07:00"}],data,start-H).length,0);
 assert.equal(evaluateAlarms([{...base,notice_hours:0}],data,start+H).length,1);
});
test("tomorrow requires 23/24/25 complete local hours, no forecast",()=>{
 for(const [now,begin,count] of [["2027-01-01T12:00Z","2027-01-01T23:00Z",96],["2027-03-27T12:00Z","2027-03-27T23:00Z",92],["2027-10-30T12:00Z","2027-10-30T22:00Z",100]]){
  const n=ms(now),s=ms(begin),data=slots(s,count);
  assert.equal(tomorrowReady(data.slice(1),n),null);
  const x=tomorrowReady(data,n);assert.equal(x.startMs,s);assert.equal(x.endMs,s+count*Q);
  const a={id:"t",enabled:1,mode:"tomorrow"};assert.equal(evaluateAlarms([a],data,n)[0].startTime,new Date(s).toISOString());
 }
});
test("legacy spot does not use total tariffs",()=>{
 const a={id:"old",enabled:1,threshold:.2,notice_hours:1};
 assert.equal(evaluateAlarms([a],slots(start,4),start-H)[0].price,.1);
});
