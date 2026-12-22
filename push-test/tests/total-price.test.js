import test from "node:test";
import assert from "node:assert/strict";
import {totalPrice,withTotalPrices} from "../src/total-price.js";
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
test("2026 rates and Elforbundet do not change before midnight Copenhagen",()=>near(totalPrice(.8,"2026-12-31T22:59:00Z","elforbundet"),1+.3982+.123*1.25));
test("2027 rates and Elforbundet switch exactly at midnight Copenhagen",()=>near(totalPrice(.8,"2026-12-31T23:00:00Z","elforbundet"),1.32515));
test("2027 peak, off peak, summer and day boundaries",()=>{
  near(totalPrice(.8,"2027-01-01T05:00:00Z","elforbundet"),1.61505);
  near(totalPrice(.8,"2027-01-01T16:00:00Z","elforbundet"),2.48445);
  near(totalPrice(.8,"2027-01-01T20:00:00Z","elforbundet"),1.61505);
  near(totalPrice(.8,"2027-04-01T15:00:00Z","elforbundet"),1+.5652+.113*1.25+.039);
});
test("Andel and OK remain independently selectable",()=>{
  near(totalPrice(.8,"2027-01-01T05:00:00Z","andel")-totalPrice(.8,"2027-01-01T05:00:00Z","ok"),.1463);
});
test("valid negative spot and reject malformed input",()=>{
  assert.ok(Number.isFinite(totalPrice(-.2,"2027-01-01T02:00:00Z","elforbundet")));
  assert.throws(()=>totalPrice(null,"2027-01-01T02:00:00Z","ok"));
  assert.throws(()=>totalPrice(.2,"invalid","ok"));
  assert.throws(()=>totalPrice(.2,"2027-01-01T02:00:00Z","unknown"));
});
test("alarm price uses the total, while preserving the original spot input",()=>{
 const startMs=Date.parse("2026-12-31T23:00:00Z");
 const [r]=withTotalPrices([{startMs,price:.8}],"elforbundet");
 near(r.price,1.32515);near(r.spotPrice,.8);
});

// Regression: prices must be identical to the currently published 14.8.7 algorithm.
const original = new Function("$", "const dkParts=new Intl.DateTimeFormat(\"en-GB\",{timeZone:\"Europe/Copenhagen\",year:\"numeric\",month:\"2-digit\",day:\"2-digit\",hour:\"2-digit\",hourCycle:\"h23\"});\nfunction dk(t){return Object.fromEntries(dkParts.formatToParts(t).map(x=>[x.type,x.value]))}\nconst tariffVersions=[{from:\"2026-01-01\",radius:[.1327,.1991,.5176,.3982,1.1945],energinet:.115,elafgift:.008},{from:\"2027-01-01\",radius:[.1449,.2174,.5652,.4348,1.3042],energinet:.105,elafgift:.008}];\nfunction tariff(t){const d=dk(t),key=d.year+\"-\"+d.month+\"-\"+d.day;return [...tariffVersions].reverse().find(x=>x.from<=key)||tariffVersions[0]}\nfunction radiusTariff(t){const d=dk(t),m=+d.month,h=+d.hour,r=tariff(t).radius,winter=m>=10||m<=3;return h<6?r[0]:h>=17&&h<21?(winter?r[4]:r[2]):winter?r[3]:r[1]}\n// Interpret legacy offset-free timestamps as Danish civil time; reject nonexistent hours.\nfunction parseDanishTime(value,occurrence=0){\n if(typeof value!==\"string\")return new Date(NaN);\n if(/(?:Z|[+-]\\d{2}:?\\d{2})$/i.test(value))return new Date(value);\n const m=value.match(/^(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2})(?::(\\d{2}))?$/);\n if(!m)return new Date(NaN);\n const utc=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0));\n const candidates=[2,1].map(offset=>new Date(utc-offset*3600000)).filter(t=>{const d=dk(t);return d.year===m[1]&&d.month===m[2]&&d.day===m[3]&&d.hour===m[4]});\n return candidates[occurrence]||new Date(NaN);\n}\nfunction nextHour(t){return new Date((Math.floor(t.getTime()/3600000)+1)*3600000)}\nconst suppliers={\nandel:{name:\"Andel Energi · FlexEnergi\",kwh:.1463,info:\"14,63 øre/kWh i Andel-tillæg\"},\nok:{name:\"OK · El Højt Forbrug\",kwh:0,info:\"0 øre/kWh i tillæg · 49 kr./md. abonnement (abonnement er ikke med i timeprisen)\"},\nelforbundet:{name:\"Elforbundet\",kwh:0,info:\"0 øre/kWh i pristillæg · 0 kr./md. abonnement\"}\n};\nfunction supplier(t=new Date()){const key=$(\"supplier\")?.value||\"andel\";const base=suppliers[key]||suppliers.andel;if(key===\"elforbundet\"&&t.getTime()>=Date.parse(\"2027-01-01T00:00:00+01:00\"))return {...base,kwh:.039,info:\"3,9 øre/kWh i pristillæg · 0 kr./md. abonnement\"};return base}\nfunction displayForecastTotal(spot,t){return totalPrice(spot,t)}\nfunction totalPrice(spot,t){const vat=1.25,{energinet,elafgift}=tariff(t);return spot*vat+radiusTariff(t)+(energinet+elafgift)*vat+supplier(t).kwh}\nreturn totalPrice;");
test("matches live 14.8.7 algorithm across all suppliers and band boundaries",()=>{
 for(const supplier of ["andel","ok","elforbundet"]){const price=original(()=>({value:supplier}));for(const day of ["2026-12-31","2027-01-01","2027-04-01","2027-10-31"])for(let h=0;h<24;h++){
 const t=new Date(day+"T"+String(h).padStart(2,"0")+":00:00Z");near(totalPrice(.8,t,supplier),price(.8,t));}}
});
