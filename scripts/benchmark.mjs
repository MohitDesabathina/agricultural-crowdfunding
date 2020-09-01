import {deploy} from '../src/chain.ts'
import {performance} from 'node:perf_hooks'
import {cpus,platform} from 'node:os'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {chain,accounts,as,contract:f,address}=await deploy()
const a=as(accounts[1]),b=as(accounts[2]),w=as(accounts[5])
const rows=[]
async function tx(id,op,fn){
 const t=performance.now(),r=await (await fn()).wait()
 assert.equal(r.status,1)
 rows.push({id,op,gas:Number(r.gasUsed),ms:performance.now()-t})
}
async function at(n){await chain.provider.request({method:'evm_setNextBlockTimestamp',params:[n]})}
try{
 let expected=0n
 for(let i=1;i<=100;i++){
 await tx(i,'open',()=>f.open(100))
 const end=Number((await f.farms(i)).close)
 await tx(i,'back',()=>a.back(i,{value:60}));await tx(i,'back',()=>b.back(i,{value:40}))
 await at(end);await tx(i,'vote',()=>a.vote(i,true))
 await at(end+90);await tx(i,'release',()=>f.settle(i))
 if(i%2){
 await tx(i,'storm',()=>w.storm(i))
 await tx(i,'refund',()=>a.refund(i));await tx(i,'refund',()=>b.refund(i))
 }else{
 await tx(i,'vote',()=>a.vote(i,true));await at(end+180);await tx(i,'release',()=>f.settle(i))
 }
 expected+=100n
 assert.equal(await f.escrow(),0n)
 assert.equal(await chain.ethers.provider.getBalance(address),expected)
 assert.equal(await f.credit(accounts[0].address),BigInt(i*50+Math.floor(i/2)*50))
 assert.equal(await f.credit(accounts[1].address),BigInt(Math.ceil(i/2)*30))
 assert.equal(await f.credit(accounts[2].address),BigInt(Math.ceil(i/2)*20))
 }
 for(let i=0;i<3;i++)await tx(0,'withdraw',()=>as(accounts[i]).withdraw())
 assert.equal(await chain.ethers.provider.getBalance(address),0n)
 mkdirSync('.runtime',{recursive:true})
 const dir=mkdtempSync('.runtime/bench-')
 writeFileSync(dir+'/raw.json',JSON.stringify({cpu:cpus()[0].model,cores:cpus().length,os:platform(),node:process.version,rows}))
 console.log(dir,rows.length)
 for(const k of ['ms','gas']){
 const vals=rows.map(r=>r[k]).sort((a,b)=>a-b)
 console.log(k,[.5,.95,.99].map(p=>vals[Math.ceil(p*vals.length)-1]))
 }
}finally{await chain.close()}
