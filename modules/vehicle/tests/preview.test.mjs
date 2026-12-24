import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
test("entry point connects DOM controls to mock provider and handles offline without network",async()=>{
 const html=await readFile(new URL("../../../preview/vehicle/index.html",import.meta.url),"utf8");
 const els=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],{value:"",textContent:"",className:"",handlers:new Map(),addEventListener(e,fn){this.handlers.set(e,fn)}}]));
 const element=id=>{assert.ok(els.has(id),"missing HTML element: "+id);return els.get(id)};
 element("scenario").value="plugged";
 globalThis.document={getElementById:element};
 const previousFetch=globalThis.fetch;
 globalThis.fetch=()=>{throw Error("Demo must never access the network")};
 try{
  await import("../../../preview/vehicle/vehicle-ui.mjs");
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(element("soc").textContent,"63 %");assert.match(element("fresh").textContent,/Friske/);
  element("start").handlers.get("click")();assert.match(element("result").textContent,/Ingen kommando sendt/);
  for(const [scenario,expected] of [["charging","Oplader"],["unplugged","Ikke i gang"],["stale","Ikke i gang"],["unknown","Ikke i gang"]]){
   element("scenario").value=scenario;await element("scenario").handlers.get("change")();assert.equal(element("charging").textContent,expected);
  }
  element("scenario").value="stale";await element("scenario").handlers.get("change")();element("start").handlers.get("click")();assert.match(element("result").textContent,/Blokeret/);
  element("scenario").value="offline";await element("scenario").handlers.get("change")();assert.equal(element("soc").textContent,"–");assert.match(element("fresh").textContent,/offline/);
 }finally{delete globalThis.document;globalThis.fetch=previousFetch}
});
