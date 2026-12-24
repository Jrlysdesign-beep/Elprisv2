import { vehicleState } from "./state.mjs";
const SCENARIOS = Object.freeze(["plugged","charging","unplugged","stale","unknown","offline"]);
export { SCENARIOS };
export function mockProvider(scenario="plugged",clock=()=>Date.now()){
 if(!SCENARIOS.includes(scenario))throw new TypeError("Unknown mock scenario");
 return Object.freeze({async read(){
  if(scenario==="offline")throw new Error("Simulated connection unavailable");
  const now=clock();
  return vehicleState({schemaVersion:1,source:"mock",soc:63,rangeKm:171,plugged:scenario!=="unplugged",
   charging:scenario==="charging"?"charging":"idle",
   sampledAt:scenario==="unknown"?null:new Date(now-(scenario==="stale"?90*60000:0)).toISOString()});
 }});
}
