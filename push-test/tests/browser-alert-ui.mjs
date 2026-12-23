import { createRequire } from "node:module";
const {chromium}=createRequire(import.meta.url)("playwright");
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const browser=await chromium.launch({executablePath:"/usr/bin/chromium",args:["--no-sandbox"]});
try {
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:"block"});
 const fake="https://elprisv2-ui-isolated-test.pages.dev/";
 let rows=[],supplier="andel";const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem("elprisPriceAlertsV2Token","mock-token"));
 await page.route("**/*",async route=>{
  const u=new URL(route.request().url()),path=u.pathname;
  if(u.origin===new URL(fake).origin){
   const file=path==="/"?"index.html":path.slice(1);
   if(["index.html","price-alerts.js","sw.js"].includes(file))return route.fulfill({body:await readFile(file),contentType:file.endsWith(".js")?"text/javascript":"text/html"});
   if(file==="prices.json")return route.fulfill({json:{area:"DK2",hours:[{time:"2026-12-23T09:00:00",price:.1}]}});
   return route.fulfill({status:404});
  }
  if(u.hostname==="elpris-push-isolated-test.jrlysdesign.workers.dev"){
   const headers={"access-control-allow-origin":new URL(fake).origin,"access-control-allow-headers":"authorization,content-type","access-control-allow-methods":"GET,POST,DELETE,OPTIONS"};
   if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers});
   let data;
   if(path==="/health")data={alarmApiVersion:2,pushConfigured:true,automaticEnabled:false};
   else if(path==="/api/alarms/supplier"){supplier=route.request().postDataJSON().supplier;data={ok:true}}
   else if(path==="/api/alarms"&&route.request().method()==="POST"){
    const b=route.request().postDataJSON();rows.push({id:String(rows.length+1),mode:b.mode,threshold:b.threshold,notice_hours:b.noticeHours,quiet_start:b.quietStart,quiet_end:b.quietEnd});data={id:rows.at(-1).id};
   } else if(path==="/api/alarms")data=rows;
   else if(path.startsWith("/api/alarms/")){rows=rows.filter(x=>x.id!==path.split("/").at(-1));data={ok:true}}
   else data={ok:true};
   return route.fulfill({json:data,headers});
  }
  return route.fulfill({status:404});
 });
 await page.goto(fake);await page.locator("#alarmOpen").click();
 await page.waitForFunction(()=>document.querySelector("#alarmStatus").textContent.includes("Testtilstand"));
 await page.locator("#alarmQuiet").check();
 await page.locator("#alarmSave").click();
 await page.waitForFunction(()=>document.querySelector("#alarmList").textContent.includes("Samlet pris"));
 assert.equal(rows[0].quiet_start,"22:00");
 await page.locator("#alarmMode").selectOption("tomorrow");
 await page.locator("#alarmSave").click();
 await page.waitForFunction(()=>document.querySelector("#alarmList").textContent.includes("Morgendagens"));
 await page.locator("#alarmList li").first().getByRole("button",{name:"Slet"}).click();
 await page.waitForFunction(()=>document.querySelectorAll("#alarmList li").length===1);
 await page.locator("#alarmClose").click();
 await page.locator("#supplier").selectOption("elforbundet");
 await page.waitForFunction(()=>document.querySelector("#alarmStatus").textContent.includes("Elselskab opdateret"));
 assert.equal(supplier,"elforbundet");
 assert.deepEqual(errors,[]);
 console.log("PASS: mobile Chromium bell, full-price alarm, quiet hours, tomorrow alarm, deletion, supplier sync (mock server)");
} finally {await browser.close()}
