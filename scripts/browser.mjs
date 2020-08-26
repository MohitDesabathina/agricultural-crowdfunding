import {launch} from '../src/http.ts';
import {mkdtempSync,writeFileSync} from 'node:fs';
const folder=mkdtempSync('.runtime/browser-');
console.log(folder);
const app=await launch(folder+'/local.sqlite',0);
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const exe=process.platform==="darwin"?"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome":"C:/Program Files/Google/Chrome/Application/chrome.exe";
const chrome=spawn(exe,[
  '--headless','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync',
  '--remote-debugging-pipe','--user-data-dir='+resolve(folder+'/profile'),'about:blank'
],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']});
let serial=0,buffer='';
const pending=new Map();
chrome.stdio[4].setEncoding('utf8');
chrome.stdio[4].on('data',chunk=>{
  buffer+=chunk;
  while(buffer.includes('\0')){
    const end=buffer.indexOf('\0');
    const packet=JSON.parse(buffer.slice(0,end));
    buffer=buffer.slice(end+1);
    const callback=pending.get(packet.id);
    if(callback)callback(packet);
  }
});
function send(method,params={},sessionId){
  return new Promise((resolve,reject)=>{
    const id=++serial;
    const timeout=setTimeout(()=>reject(Error('Timeout '+method)),8000);
    pending.set(id,packet=>{
      clearTimeout(timeout);
      pending.delete(id);
      if(packet.error)reject(Error(packet.error.message)); else resolve(packet.result);
    });
    chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
  });
}
try{
  const {targetId}=await send('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
  const page=(method,params)=>send(method,params,sessionId);
  async function read(expression){
    const response=await page('Runtime.evaluate',{expression,returnByValue:true});
    return response.result.value;
  }
  async function waitFor(expression){
    for(let i=0;i<300;i++){
      if(await read(expression))return;
      await sleep(50);
    }
    throw Error('Timeout '+expression);
  }
  async function key(key,code){
    for(const type of ['keyDown','keyUp']){
      await page('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code,
        ...(type==='keyDown'&&key==='Enter'?{text:'\r'}:{})});
    }
  }
  async function tab(selector){
    for(let n=0;n<16;n++){
      await key('Tab',9);
      if(await read('document.activeElement.matches('+JSON.stringify(selector)+')')){
        assert.ok(await read('parseFloat(getComputedStyle(document.activeElement).outlineWidth)>=2'),selector);
        return;
      }
    }
    throw Error('Unreachable '+selector);
  }

  async function theme(value){
    await page('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value}]});
    await sleep(100);
  }
  async function shot(name){
    const {data}=await page('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
    writeFileSync(folder+'/'+name+'.png',Buffer.from(data,'base64'));
  }
  const size=(width,height)=>page('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  const go=url=>page('Page.navigate',{url});
  const ready="document.querySelector('fieldset')?.disabled===false";
  async function until(expression){
    await waitFor(ready+" && ("+expression+")");
  }
  async function click(text,expected){
    const name=JSON.stringify(text);
    await until("[...document.querySelectorAll('button')].some(b=>!b.disabled&&b.textContent==="+name+")");
    await read("[...document.querySelectorAll('button')].find(b=>b.textContent==="+name+").click()");
    await until(expected);
  }
  const select=async(selector,value)=>{
    await read("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");el.value='"+value+"';el.dispatchEvent(new Event('change',{bubbles:true}))})()");
    await sleep(80);
  };
  const has=t=>"document.body.innerText.includes("+JSON.stringify(t)+")";
  await size(1180,980);await go(app.url);
  await until("!!document.querySelector('#new')");
  await tab('#new');await key('Enter',13);
  await until(has("Meadow 1"));
  await read("window.realFetch=window.fetch;window.fetch=async(...args)=>{const res=await window.realFetch(...args);if(args[0]==='/action'){window.fetch=window.realFetch;throw Error('fixture lost response')}return res};true");
  await read("[...document.querySelectorAll('button')].find(b=>b.textContent==='Back farm').click()");
  await waitFor("document.querySelector('[role=alert] button')?.disabled===false && document.querySelector('fieldset').disabled");
  await read("document.querySelector('[role=alert] button').click()");
  await until(has("100 / 100"));
  assert.equal(await read("sessionStorage.getItem('fieldwork.pending')"),null);
  await click("+120 s",has("Vote 1"));
  await click("Approve",has("Vote recorded"));
  assert.ok(await read(has("Majority secured")));
  await click("Needs action (0)",has("No outstanding votes"));
  await click("Show all farms",has("Meadow 1"));
  await shot("portfolio");
  await click("+90 s",has("Settle round"));
  await click("Settle round",has("Vote 2"));
  await click("Simulate storm",has("Confirm storm"));
  await click("Confirm storm",has("Claim 50"));
  assert.ok(await read(has("50 units to claim")));
  await theme('dark');await shot('weather');
  await click("Claim 50",has("Withdraw 50"));
  await click("Withdraw 50",has("Payment withdrawn"));
  await size(390,1250);await sleep(160);
  assert.ok(await read("document.documentElement.scrollWidth<=390"));
  await shot('mobile');
  console.log("PASS keyboard create, back, vote, release, simulated storm, claim and withdraw");
} finally {
  try{await send('Browser.close');}finally{
    if(chrome.exitCode===null)chrome.kill();
    await app.close();
  }
}
