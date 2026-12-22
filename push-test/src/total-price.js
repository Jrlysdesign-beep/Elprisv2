// Mirrors Elpris 14.8.7 in DKK/kWh. Inputs are official spot prices excluding VAT.
const clock=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Copenhagen",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"});
const rates=[
  {from:"2026-01-01",radius:[.1327,.1991,.5176,.3982,1.1945],energinet:.115,elafgift:.008},
  {from:"2027-01-01",radius:[.1449,.2174,.5652,.4348,1.3042],energinet:.105,elafgift:.008}
];
export function totalPrice(spot,time,supplier){
  if(typeof spot!=="number"||!Number.isFinite(spot)||!["andel","ok","elforbundet"].includes(supplier))throw new Error("Invalid price or supplier");
  const t=new Date(time);
  if(!Number.isFinite(t.getTime()))throw new Error("Invalid time");
  const d=Object.fromEntries(clock.formatToParts(t).map(x=>[x.type,x.value]));
  const day=d.year+"-"+d.month+"-"+d.day,h=Number(d.hour),m=Number(d.month),winter=m>=10||m<=3;
  const r=rates.findLast(r=>r.from<=day);
  if(!r)throw new Error("No tariff for date");
  const band=h<6?0:h>=17&&h<21?(winter?4:2):(winter?3:1);
  const markup=supplier==="andel"?.1463:supplier==="elforbundet"&&day>="2027-01-01"?.039:0;
  return spot*1.25+r.radius[band]+(r.energinet+r.elafgift)*1.25+markup;
}
export function withTotalPrices(intervals,supplier) {
  return intervals.map(({startMs,price,...other})=>({startMs,spotPrice:price,price:totalPrice(price,startMs,supplier),...other}));
}
