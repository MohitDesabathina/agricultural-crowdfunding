import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {openLab} from '../src/lab.ts'
import {launch} from '../src/http.ts'
import {review} from '../src/review.ts'
test('next block, strict even majority and unreleased claims',()=>{
 const f={id:1,target:100,raised:100,close:120,released:0,support:50,failed:false,
   positions:[{stake:50,lastVote:1},{stake:50,lastVote:0}]}
 assert.equal(review(f,118,1).slots,1)
 assert.equal(review(f,119,2).canVote,true)
 assert.equal(review(f,119,1).canVote,false)
 assert.equal(review(f,119,1).needed,2)
 assert.equal(review({...f,target:102,raised:102},119,1).needed,2)
 assert.equal(review({...f,support:52},119,1).needed,0)
 assert.equal(review(f,209,2).phase,'Settlement')
 assert.equal(review({...f,raised:50},119,2).phase,'Settlement')
 assert.equal(review({...f,failed:true},209,1).refund,50)
 assert.equal(review({...f,failed:true,released:1},209,1).refund,25)
 assert.equal(review({...f,released:2},340,1).remaining,0)
})
function path(){mkdirSync('.runtime',{recursive:true});return mkdtempSync('.runtime/test-')+'/farm.sqlite'}
test('competing final deposits, failed commit and stale writer',async()=>{
 const file=path(),lab=await openLab(file)
 const stale=await openLab(file)
 const db=new DatabaseSync(file)
 try{
 const open={kind:'open',target:100} as const
 const first=await lab.write('create-01',open)
 assert.deepEqual(await lab.write('create-01',open),first)
 await assert.rejects(stale.write('stale-01',open))
 await assert.rejects(lab.write('create-01',{...open,target:10}))
 const settled=await Promise.allSettled([1,2].map(actor=>lab.write('deposit-'+actor,{kind:'back',actor,farm:1,amount:60})))
 assert.equal(settled.filter(r=>r.status==='fulfilled').length,1)
 db.exec("CREATE TRIGGER fault BEFORE UPDATE ON meta BEGIN SELECT RAISE(ABORT,'fixture'); END;")
 await assert.rejects(lab.write('final-40',{kind:'back',actor:2,farm:1,amount:40}),/fixture/)
 const state=await lab.state()
 assert.equal(state.balance,60);assert.equal(state.farms[0].raised,60)
 }finally{db.close();await stale.close();await lab.close()}
})
test('origin, payload validation and persisted HTTP state',async()=>{
 const file=path()
 let server=await launch(file,0)
 const call=(url:string,body:string,origin=server.url)=>fetch(server.url+url,{method:'POST',headers:{'X-Fieldwork':'local','Content-Type':'application/json',Origin:origin},body})
 try{
 assert.equal((await call('/state','{}','https://invalid.example')).status,403)
 assert.equal((await call('/action','{')).status,400)
 assert.equal((await call('/action','{}')).status,422)
 assert.equal((await call('/action',JSON.stringify({request:'farm-test',action:{kind:'open',target:60}}))).status,200)
 await server.close();server=await launch(file,0)
 const state=await call('/state','{}')
 assert.equal(state.headers.get('cache-control'),'no-store')
 assert.equal((await state.json()).farms[0].target,60)
 }finally{await server.close()}
})
