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
