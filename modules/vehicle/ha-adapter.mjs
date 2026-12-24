// Private transport must be injected by a future authenticated local bridge.
// No URL, credentials, command routing, network implementation or live entity IDs.
import { vehicleState } from "./state.mjs";
const id=/^(sensor|binary_sensor)\.[a-z0-9_]+$/;
const optional = ["range","plugged","charging","sampledAt"];
function value(result){return result&&typeof result.state==="string"?result.state:null}
function numeric(s){return typeof s==="string"&&/^-?\d+(?:\.\d+)?$/.test(s)?Number(s):null}
export function createHaProvider({readEntity,entities,chargingMap={}}={}){
 if(typeof readEntity!=="function"||!id.test(entities?.soc??""))throw new TypeError("Read-only entity transport and SOC sensor required");
 // Only named sensor/binary_sensor IDs are accepted; no service/command target.
 for(const k of optional)if(entities[k]!=null&&(typeof entities[k]!=="string"||!id.test(entities[k])))throw new TypeError("Invalid sensor id");
 const mapping={...entities};
 return Object.freeze({async read(){
  const keys=["soc",...optional].filter(k=>mapping[k]);
  const rows=await Promise.all(keys.map(async k=>[k,value(await readEntity(mapping[k]))]));
  const r=Object.fromEntries(rows);
  return vehicleState({schemaVersion:1,source:"ha",soc:numeric(r.soc),rangeKm:numeric(r.range),
   plugged:r.plugged==="on"?true:r.plugged==="off"?false:null,
   charging:Object.hasOwn(chargingMap,r.charging)?chargingMap[r.charging]:"unknown",
   // No fallback to Home Assistant last_updated: it is not the vehicle sample time.
   sampledAt:r.sampledAt??null});
 }});
}
