import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import type {Action,openLab} from '../src/lab.ts'
import {review} from '../src/review.ts'
const pendingKey='fieldwork.pending'
class Rejected extends Error {}
type State=Awaited<ReturnType<Awaited<ReturnType<typeof openLab>>['state']>>
async function post(route:string,body:object){
 const r=await fetch('/'+route,{method:'POST',headers:{'X-Fieldwork':'local','Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)})
 if(r.status===409||r.status===422)throw new Rejected()
 if(!r.ok)throw Error('Unavailable')
 return r.json()
}
function App(){
 const [s,set]=useState<State>({time:0,farms:[],credits:[],escrow:0,balance:0})
 const [actor,choose]=useState(1),[target,goal]=useState(100),[amount,pledge]=useState(100)
 const [storm,ask]=useState(0),[busy,lock]=useState(true),[note,msg]=useState('Opening portfolio')
 const [priority,filter]=useState(false)
 const [retry,remember]=useState(()=>sessionStorage.getItem(pendingKey)||'')
 const items=s.farms.map(f=>({f,...review(f,s.time,actor)}))
 const due=items.filter(i=>i.priority)
 async function run(action?:Action,replay=false){
 lock(true);ask(0)
 try{
 if(action||replay){
   const encoded=replay?retry:JSON.stringify({request:crypto.randomUUID(),action})
   sessionStorage.setItem(pendingKey,encoded)
   remember(encoded)
   const command=JSON.parse(encoded)
   await post('action',command)
   action=command.action
   if(action?.kind==='open')filter(false)
 }
 set(await post('state',{}))
 if(action){sessionStorage.removeItem(pendingKey);remember('')}
 msg(action?.kind==='withdraw'?'Payment withdrawn':action?'Recorded on the local chain':'Portfolio ready')
 }catch(error){
   if(error instanceof Rejected){
     sessionStorage.removeItem(pendingKey);remember('')
     msg('Action rejected. Refresh to check the phase and amount.')
   }else msg('Request interrupted. Check the portfolio before continuing.')
 }
 finally{lock(false)}
 }
 useEffect(()=>{void run()},[])
 return <main><header><strong>❧ Fieldwork</strong><span>LOCAL CHAIN · DEMO UNITS</span></header>
 {retry&&<section role="alert"><b>Unconfirmed request</b>
 <p>Retry with the saved request ID. The local journal prevents a second payment.</p>
 <button disabled={busy} onClick={()=>run(undefined,true)}>Retry same request</button></section>}
 <fieldset disabled={busy||!!retry}>
 <div className="hero"><small>FARM COOPERATIVE</small><h1>Project portfolio</h1>
 <p>Two milestones. A strict majority of pledged units releases each half.</p>
 <div className="stats"><div>In escrow<b>{s.escrow}</b></div><div>Grower credit<b>{s.credits[0]||0}</b></div><div>Chain time<b>{s.time} s</b></div></div></div>
 <div className="tools">
 <label>Grower target<input type="number" min="2" step="2" max="1000000" value={target||''} onChange={e=>goal(+e.target.value)}/></label>
 <button id="new" disabled={target<2||target%2!==0||target>1000000} onClick={()=>run({kind:'open',target})}>Open farm</button>
 {!!s.credits[0]&&<button onClick={()=>run({kind:'withdraw',actor:0})}>Collect grower credit</button>}
 <button className="alt" onClick={()=>run({kind:'advance',seconds:120})}>+120 s</button>
 <button className="alt" onClick={()=>run({kind:'advance',seconds:90})}>+90 s</button>
 <button className="alt" onClick={()=>run()}>Refresh</button></div>
 <div className="tools">
 <label>Simulated backer<select value={actor} onChange={e=>{choose(+e.target.value);ask(0)}}>{[1,2,3,4].map(i=><option key={i} value={i}>Backer {i}</option>)}</select></label>
 <label>Even pledge<input type="number" min="2" step="2" value={amount||''} onChange={e=>pledge(+e.target.value)}/></label>
 <button disabled={!s.credits[actor]} onClick={()=>run({kind:'withdraw',actor})}>Withdraw {s.credits[actor]||0}</button>
 <span role="status">{busy?'Working…':note}</span></div>
 {!s.farms.length&&<section><h2>No farms yet</h2><p>Open a farm with an even target, then back it before the 120 second funding window ends.</p></section>}
 {!!items.length&&<div className="tools review" aria-live="polite">
 <b>Backer {actor} · {items.reduce((sum,i)=>sum+i.refund,0)} units to claim</b>
 <span>{items.filter(i=>i.canVote).length} votes due · {items.filter(i=>i.phase==='Settlement').length} to settle</span>
 <button className="alt" aria-pressed={priority} onClick={()=>filter(!priority)}>
 {priority?'Show all farms':'Needs action ('+due.length+')'}</button>
 </div>}
 {priority&&!due.length&&<p>No outstanding votes, settlements or claims for this backer.</p>}
 <div className="grid">{(priority?due:items).map(({f,phase,remaining,refund,slots,needed,outstanding})=>{
 const farm=f.id,p=f.positions[actor-1],round=f.released+1
 const active=!f.failed&&f.released<2
 const left=slots+1
 return <section key={farm}><small>{phase}</small><h2>Meadow {farm}</h2>
 <b>{f.raised} / {f.target} units pledged</b><progress max={f.target} value={f.raised}/>
 <p>Your unclaimed stake · {remaining} units<br/>Milestones released · {f.released} / 2</p>
 {active&&phase!=='Settlement'&&<p>{slots} action slots left · Each action uses 1 s</p>}
 {phase.startsWith('Vote')&&<p className="outlook">{needed===0?'Majority secured':needed>outstanding?
 'Majority no longer possible':needed+' more approval units needed · '+outstanding+' unvoted'}</p>}
 {phase==='Settlement'&&<p className="outlook">{f.raised===f.target&&needed===0?
 'Settlement releases '+f.target/2+' units to the grower.':'Settlement unlocks '+remaining+' units for you to claim.'}</p>}
 {phase==='Funding'&&<button disabled={amount<2||amount%2!==0||amount+f.raised>f.target||left<=1} onClick={()=>run({kind:'back',farm,actor,amount})}>Back farm</button>}
 {phase.startsWith('Vote')&&<><p>Support · {f.support} of {f.target} units</p>{p.lastVote===round?<b>Vote recorded</b>:<>{(['yes','no'] as const).map(kind=><button key={kind} disabled={!p.stake||left<=1} onClick={()=>run({kind,farm,actor})}>{kind==='yes'?'Approve':'Reject'}</button>)}</>}</>}
 {phase==='Settlement'&&<button onClick={()=>run({kind:'settle',farm})}>Settle round</button>}
 {refund>0&&<button onClick={()=>run({kind:'refund',farm,actor})}>Claim {refund}</button>}
 {active&&<footer>Simulated weather oracle<br/>{storm===farm?<><button onClick={()=>run({kind:'storm',farm})}>Confirm storm</button><button className="alt" onClick={()=>ask(0)}>Cancel</button><p>Stops this farm and unlocks unreleased funds for refunds.</p></>:<button className="alt" onClick={()=>ask(farm)}>Simulate storm</button>}</footer>}
 </section>
 })}</div>
 </fieldset><p>All roles are simulated. No real funds or weather feeds.</p></main>
}
createRoot(document.querySelector('#root')!).render(<App/>)
