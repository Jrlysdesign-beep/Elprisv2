import { mockProvider } from "../../modules/vehicle/mock-provider.mjs";
import { freshness,simulateChargeIntent } from "../../modules/vehicle/state.mjs";
const $=id=>document.getElementById(id);
const label={charging:"Oplader",idle:"Ikke i gang",complete:"Færdig",unknown:"Ukendt"};
const quality={fresh:"Friske testdata",stale:"Forældede testdata",unknown:"Ukendt prøvetid",unavailable:"Ingen data"};
const reasons={"simulation-only":"Betingelser opfyldt i demoen","status-not-fresh":"Blokeret: status er ikke frisk","not-confirmed-plugged":"Blokeret: ladekabel ikke bekræftet","charging-status-unknown":"Blokeret: ladestatus ukendt","already-in-requested-state":"Ingen ændring nødvendig"};
let state=null,sequence=0;
function render(s){
 const q=freshness(s);
 $("fresh").textContent=quality[q];$("fresh").className=q==="fresh"?"fresh":"";
 $("soc").textContent=s?.soc!=null?s.soc+" %":"–";$("battery").value=s?.soc??0;
 $("range").textContent=s?.rangeKm!=null?s.rangeKm+" km":"–";
 $("plugged").textContent=s?.plugged===true?"Tilsluttet":s?.plugged===false?"Ikke tilsluttet":"Ukendt";
 $("charging").textContent=s?label[s.charging]:"Ukendt";
 $("sample").textContent=s?.sampledAt?new Date(s.sampledAt).toLocaleString("da-DK",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Copenhagen"}):"Ukendt";
}
async function refresh(){
 const seq=++sequence;
 state=null;render(null);$("result").textContent="Ingen kommando sendt.";
 try{const s=await mockProvider($("scenario").value).read();if(seq===sequence){state=s;render(s)}}
 catch{if(seq===sequence){state=null;render(null);$("fresh").textContent="Simuleret forbindelse offline"}}
}
$("refresh").addEventListener("click",refresh);$("scenario").addEventListener("change",refresh);
for(const action of ["start","stop"]){$(action).addEventListener("click",()=>{$("result").textContent=reasons[simulateChargeIntent(state,action).reason]+". Ingen kommando sendt."})}
refresh();
