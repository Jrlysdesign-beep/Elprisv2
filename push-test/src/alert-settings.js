import {totalPrice} from "./total-price.js";
import {dueAlarms,HOURLY_WINDOW_MS} from "./price-engine.js";
const Q=900000,H=3600000;
const clock=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Copenhagen",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const parts=ms=>Object.fromEntries(clock.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
const dateKey=ms=>{const p=parts(ms);return p.year+"-"+p.month+"-"+p.day};
export const validSupplier=s=>["andel","ok","elforbundet"].includes(s);
const validTime=s=>typeof s==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export function normalizeAlarm(b){
 if(!b||!["DK1","DK2"].includes(b.area))throw Error("Invalid area");
 const mode=b.mode??"spot";
 if(!["spot","total","tomorrow"].includes(mode)||mode==="total"&&(b.area!=="DK2"||!validSupplier(b.supplier)))throw Error("Invalid mode or supplier");
 const threshold=mode==="tomorrow"?0:b.threshold,noticeHours=mode==="tomorrow"?0:b.noticeHours;
 if(!Number.isFinite(threshold)||threshold<0||threshold>50||!Number.isInteger(noticeHours)||noticeHours<0||noticeHours>24)throw Error("Invalid threshold or lead time");
 const quietStart=b.quietStart??null,quietEnd=b.quietEnd??null;
 if(!(quietStart===null&&quietEnd===null)&&(!validTime(quietStart)||!validTime(quietEnd)||quietStart===quietEnd))throw Error("Invalid quiet hours");
 return {area:b.area,mode,threshold,noticeHours,supplier:mode==="total"?b.supplier:null,quietStart,quietEnd};
}
export function isQuiet(alarm,now){
 const s=alarm.quiet_start,e=alarm.quiet_end;
 if(!s||!e)return false;
 const p=parts(now),t=p.hour+":"+p.minute;
 return s<e?t>=s&&t<e:t>=s||t<e;
}
// Only complete UTC hours from official quarter-hour records. Never fill gaps.
export function hourlyPrices(intervals){
 const groups=new Map();
 for(const x of intervals){
  if(!Number.isFinite(x.price)||!Number.isFinite(x.startMs)||x.startMs%Q!==0)continue;
  const h=Math.floor(x.startMs/H)*H,g=groups.get(h)||new Map();
  g.set(x.startMs,x.price);groups.set(h,g);
 }
 return [...groups].flatMap(([startMs,g])=>g.size===4?[{startMs,price:[...g.values()].reduce((s,v)=>s+v,0)/4}]:[]).sort((a,b)=>a.startMs-b.startMs);
}
// Count every official quarter of the next Danish calendar day, including DST.
export function tomorrowReady(intervals,now){
 const local=parts(now),next=new Date(Date.UTC(+local.year,+local.month-1,+local.day+1)).toISOString().slice(0,10);
 const anchor=Date.parse(next+"T00:00:00Z");
 const expected=[];
 for(let t=anchor-3*H;t<anchor+25*H;t+=H)if(dateKey(t)===next)for(let q=0;q<4;q++)expected.push(t+q*Q);
 const actual=new Set(intervals.filter(x=>Number.isFinite(x.price)).map(x=>x.startMs));
 return expected.length>=92&&expected.every(t=>actual.has(t))?{startMs:expected[0],endMs:expected.at(-1)+Q,date:next}:null;
}
export function evaluateAlarms(alarms,intervals,now){
 const result=[],hourly=hourlyPrices(intervals),cache=new Map();
 let tomorrow;
 for(const a of alarms){
  if(!a.enabled||isQuiet(a,now))continue;
  if((a.mode??"spot")==="spot"){
   result.push(...dueAlarms([a],intervals,now,HOURLY_WINDOW_MS).map(x=>({...x,mode:"spot"})));continue;
  }
  if(a.mode==="tomorrow"){
   if(tomorrow===undefined)tomorrow=tomorrowReady(intervals,now);
   if(tomorrow)result.push({alarmId:a.id,startTime:new Date(tomorrow.startMs).toISOString(),endTime:new Date(tomorrow.endMs).toISOString(),mode:"tomorrow",date:tomorrow.date});
   continue;
  }
  if(a.mode!=="total"||!validSupplier(a.supplier)||!Number.isFinite(a.threshold)||!Number.isInteger(a.notice_hours)||a.notice_hours<0||a.notice_hours>24)continue;
  if(!cache.has(a.supplier))cache.set(a.supplier,hourly.map(x=>({...x,price:totalPrice(x.price,x.startMs,a.supplier)})));
  // A complete contiguous block of cheap hours; reservation dedup prevents repeats.
  let p=null;const aPeriods=[];
  for(const x of cache.get(a.supplier)){
   if(x.price>=a.threshold){p=null;continue}
   if(p&&p.endMs===x.startMs){p.endMs=x.startMs+H;p.price=Math.min(p.price,x.price);continue;}
   p={startMs:x.startMs,endMs:x.startMs+H,price:x.price};
   // Collect first, then evaluate the whole block rather than individual slots.
   // The list is local to this alarm.
   aPeriods.push(p);
  }
  for(const p of aPeriods){
   if(now>=p.startMs-a.notice_hours*H&&((a.notice_hours===0&&now<p.endMs)||(a.notice_hours>0&&now<=p.startMs)))
    result.push({alarmId:a.id,startTime:new Date(p.startMs).toISOString(),endTime:new Date(p.endMs).toISOString(),price:p.price,mode:"total"});
  }
 }
 return result;
}
