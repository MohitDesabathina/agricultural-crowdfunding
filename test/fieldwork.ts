import test from "node:test"
import assert from "node:assert/strict"
import {deploy} from "../src/chain.ts"
import {decodeParameter} from "web3-eth-abi"
async function fixture(t:import("node:test").TestContext){
 const {chain,accounts,contract:f,as,address}=await deploy()
 t.after(async()=>{await chain.close()})
 const [owner,a,b,other,,weather]=accounts
 const A=as(a),B=as(b),W=as(weather)
 const at=(n:number)=>chain.provider.request({method:"evm_setNextBlockTimestamp",params:[n]})
 await (await f.open(100)).wait()
 const close=Number((await f.farms(1)).close)
 async function check(){
 const credits=await Promise.all(accounts.slice(0,6).map(u=>f.credit(u.address)))
 assert.equal(await chain.ethers.provider.getBalance(address),credits.reduce((s,v)=>s+v,await f.escrow()))
 }
 return {f,owner,a,b,A,B,W,other,as,at,close,check}
}
test("no capture or oversubscription, two strict majorities",async t=>{
 const {f,owner,A,B,W,other,as,at,close,check}=await fixture(t)
 await assert.rejects(A.open(100));await assert.rejects(f.open(101))
 for(const bad of [f,W])await assert.rejects(bad.back(1,{value:2}))
 await assert.rejects(A.back(1,{value:3}));await assert.rejects(A.back(1,{value:0}))
 await A.back(1,{value:60});await assert.rejects(B.back(1,{value:42}));await B.back(1,{value:40})
 await assert.rejects(A.vote(1,true));await assert.rejects(A.storm(1))
 await at(close);await A.vote(1,true);await assert.rejects(A.vote(1,false))
 await assert.rejects(as(other).vote(1,true));await B.vote(1,false)
 await assert.rejects(f.settle(1));await at(close+90);await B.settle(1)
 assert.equal(await f.credit(owner.address),50n);await check()
 await A.vote(1,true);await at(close+180);await f.settle(1)
 assert.equal(await f.credit(owner.address),100n)
 await assert.rejects(W.storm(1));await assert.rejects(f.settle(1));await assert.rejects(A.refund(1))
 await f.withdraw();await assert.rejects(f.withdraw());await check()
})
test("simulated oracle freezes after partial release, exact even refunds",async t=>{
 const {f,A,B,W,a,b,at,close,check}=await fixture(t)
 await A.back(1,{value:62});await B.back(1,{value:38})
 await at(close);await A.vote(1,true);await at(close+90);await f.settle(1)
 await W.storm(1);await assert.rejects(B.vote(1,true));await assert.rejects(f.settle(1))
 await A.refund(1);await assert.rejects(A.refund(1));await B.refund(1)
 assert.equal(await f.credit(a.address),31n);assert.equal(await f.credit(b.address),19n)
 await check();await A.withdraw();await B.withdraw();await f.withdraw();await check()
})
test("tie fails, deadline excludes late votes",async t=>{
 const {f,A,B,a,at,close,check}=await fixture(t)
 await A.back(1,{value:50});await B.back(1,{value:50})
 await at(close);await A.vote(1,true);await at(close+90);await assert.rejects(B.vote(1,true))
 await f.settle(1);await A.refund(1);await B.refund(1)
 assert.equal(await f.credit(a.address),50n);await check()
})
test("underfunded deadline, repeated deposits and ABI",async t=>{
 const {f,A,a,at,close,check}=await fixture(t)
 await A.back(1,{value:20});await A.back(1,{value:10})
 await at(close);await assert.rejects(A.back(1,{value:70}))
 await f.settle(1);await A.refund(1);await check()
 assert.equal(decodeParameter('uint256',f.interface.encodeFunctionResult('credit',[await f.credit(a.address)])),30n)
})
