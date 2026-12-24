// Stable v1 data contract. No DOM, storage, network or credentials.
export const CONTRACT_VERSION = 1;
export const DEFAULT_MAX_AGE_MS = 30 * 60 * 1000;
const statuses = new Set(["charging","idle","complete","unknown"]);
const validNum = (n,lo,hi) => typeof n==="number"&&Number.isFinite(n)&&n>=lo&&n<=hi;
export function vehicleState(raw) {
 if(!raw||raw.schemaVersion!==1||!["mock","ha"].includes(raw.source)) throw new TypeError("Invalid vehicle status source or schema");
 const stamp=raw.sampledAt;
 const sampledAt=typeof stamp==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(stamp)&&Number.isFinite(Date.parse(stamp))?new Date(stamp).toISOString():null;
 return Object.freeze({schemaVersion:1,source:raw.source,
  soc:validNum(raw.soc,0,100)?raw.soc:null,
  rangeKm:validNum(raw.rangeKm,0,2000)?raw.rangeKm:null,
  plugged:typeof raw.plugged==="boolean"?raw.plugged:null,
  charging:statuses.has(raw.charging)?raw.charging:"unknown",
  sampledAt});
}
export function freshness(state, now=Date.now(), maxAge=DEFAULT_MAX_AGE_MS){
 if(!state||state.soc===null) return "unavailable";
 if(!Number.isFinite(now)||!Number.isFinite(maxAge)||maxAge<0) throw new TypeError("Invalid clock");
 if(!state.sampledAt) return "unknown";
 const age=now-Date.parse(state.sampledAt);
 if(!Number.isFinite(age)||age<0) return "unknown";
 return age<=maxAge?"fresh":"stale";
}
// Calculates a test outcome only. There is intentionally no command client or network path.
export function simulateChargeIntent(state,intent,now=Date.now()){
 if(!["start","stop"].includes(intent)) throw new TypeError("Unknown intent");
 let reason="simulation-only";
 if(freshness(state,now)!=="fresh")reason="status-not-fresh";
 else if(state.plugged!==true)reason="not-confirmed-plugged";
 else if(state.charging==="unknown")reason="charging-status-unknown";
 else if(intent==="start"&&state.charging==="charging"||intent==="stop"&&state.charging!=="charging")reason="already-in-requested-state";
 return Object.freeze({mode:"dry-run",intent,wouldChange:reason==="simulation-only",reason,sent:false});
}
