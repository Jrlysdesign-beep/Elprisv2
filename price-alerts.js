(()=> {
 const $=id=>document.getElementById(id);
 const api="https://elpris-push-isolated-test.jrlysdesign.workers.dev";
 const key="elprisPriceAlertsV2Token";
 // Never register from the live GitHub origin during isolated development.
 const isolated=location.origin==="https://elprisv2-ui-isolated-test.pages.dev";
 const status=s=>$("alarmStatus").textContent=s;
 const token=()=>localStorage.getItem(key);
 const supplier=()=>$("supplier").value;
 const supplierLabel=()=>$("supplier").selectedOptions[0].textContent;
 const platform=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
 const installed=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 let health;
 async function call(path,opts={}){
  if(!isolated)throw Error("Serveradgang er kun slået til på den separate testside.");
  const headers={...opts.headers};if(token())headers.authorization="Bearer "+token();
  if(opts.body)headers["content-type"]="application/json";
  const r=await fetch(api+path,{...opts,headers,cache:"no-store"});
  const data=await r.json();if(!r.ok)throw Error(data.error||"Serverfejl "+r.status);
  return data;
 }
 async function ready(){
  health=await call("/health");
  if(health.alarmApiVersion!==2||!health.pushConfigured)throw Error("Den nye alarmserver er endnu ikke klar.");
  return health;
 }
 const body=obj=>({method:"POST",body:JSON.stringify(obj)});
 function toggle(){
  $("alarmPriceFields").hidden=$("alarmMode").value==="tomorrow";
  $("alarmQuietFields").hidden=!$("alarmQuiet").checked;
  $("alarmSupplier").textContent="Elselskab: "+supplierLabel();
 }
 async function syncSupplier(){if(token()){await ready();await call("/api/alarms/supplier",body({supplier:supplier()}));}}
 async function list(){
  const target=$("alarmList");target.replaceChildren();
  if(!token()){target.textContent="Aktivér notifikationer først.";return}
  const alarms=await call("/api/alarms");
  for(const a of alarms){
   const li=document.createElement("li"),label=document.createElement("span");
   const kind=a.mode==="tomorrow"?"Morgendagens priser er klar":(a.mode==="total"?"Samlet pris":"Spotpris")+" under "+Number(a.threshold).toLocaleString("da-DK")+" kr./kWh · "+a.notice_hours+" t før";
   label.textContent=kind+(a.quiet_start?" · stille "+a.quiet_start+"–"+a.quiet_end:"");
   const del=document.createElement("button");del.type="button";del.textContent="Slet";del.onclick=async()=>run(async()=>{await call("/api/alarms/"+encodeURIComponent(a.id),{method:"DELETE"});await list();status("Alarm slettet.")});
   li.append(label,del);target.append(li);
  }
  if(!alarms.length)target.textContent="Ingen gemte alarmer.";
 }
 async function run(fn){try{await fn()}catch(e){status(e.message||"Kunne ikke gennemføre.")}}
 $("alarmOpen").onclick=()=>{$("alarmDialog").showModal();toggle();run(async()=>{await ready();await syncSupplier();await list();status(health.automaticEnabled?"Automatiske alarmer er aktive.":"Testtilstand: automatisk afsendelse er slået fra.")})};
 $("alarmClose").onclick=()=>$("alarmDialog").close();
 $("alarmMode").onchange=toggle;$("alarmQuiet").onchange=toggle;
 $("supplier").addEventListener("change",()=>{toggle();if(token())run(async()=>{await syncSupplier();await list();status("Elselskab opdateret på serveren.")})});
 $("alarmEnable").onclick=()=>run(async()=>{
  if(!isolated)throw Error("Kun den separate testside kan registrere telefoner.");
  if(platform()&&!installed())throw Error("På iPhone: tilføj Elpris til hjemmeskærmen, og åbn den derfra.");
  if(!("Notification" in window)||!("PushManager" in window)||!("serviceWorker" in navigator))throw Error("Browseren understøtter ikke Web Push.");
  if(await Notification.requestPermission()!=="granted")throw Error("Notifikationer blev ikke tilladt.");
  await ready();
  if(token()){await syncSupplier();await list();status("Denne telefon er allerede registreret.");return}
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(sub)throw Error("Denne installation har allerede en pushregistrering uden tilhørende adgang. Fjern og geninstallér kun testappen for at starte forfra.");
  const {publicKey}=await call("/api/vapid");
  const s=publicKey.replace(/-/g,"+").replace(/_/g,"/");const bytes=Uint8Array.from(atob(s.padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
  sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
  try{const data=await call("/api/register",body({subscription:sub.toJSON()}));localStorage.setItem(key,data.token)}
  catch(e){await sub.unsubscribe();throw e}
  await list();status("Telefonen er registreret. Prøv en testbesked.");
 });
 $("alarmTest").onclick=()=>run(async()=>{await ready();if(!token())throw Error("Aktivér notifikationer først.");await call("/api/test-push",{method:"POST"});status("Testbesked accepteret af push-tjenesten. Kontrollér telefonen.")});
 $("alarmForm").onsubmit=e=>{e.preventDefault();run(async()=>{
  await ready();if(!token())throw Error("Aktivér notifikationer først.");
  const mode=$("alarmMode").value;
  const quiet=$("alarmQuiet").checked;
  await call("/api/alarms",body({area:"DK2",mode,supplier:supplier(),threshold:$("alarmThreshold").valueAsNumber,noticeHours:$("alarmLead").valueAsNumber,quietStart:quiet?$("alarmQuietStart").value:null,quietEnd:quiet?$("alarmQuietEnd").value:null}));
  await list();status("Alarm gemt"+(health.automaticEnabled?".":". Automatisk afsendelse er endnu slået fra."));
 })};
})();
