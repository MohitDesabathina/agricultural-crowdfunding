import {DatabaseSync} from "node:sqlite";
import {createHash} from "node:crypto";
import {deploy} from "./chain.ts";

export type Action=
 | {kind:"open",target:number}
 | {kind:"advance",seconds:number}
 | {kind:"back",actor:number,farm:number,amount:number}
 | {kind:"yes"|"no"|"refund",actor:number,farm:number}
 | {kind:"settle"|"storm",farm:number}
 | {kind:"withdraw",actor:number};
type Event={action:Action};
type Receipt={kind:string,gas:number,time:number};
const epoch=4102444800;
function ensure(value:unknown):asserts value{
  if(!value)throw Error("Invalid action or ledger");
}
function range(n:number,min:number,max:number){
  ensure(Number.isSafeInteger(n) && n>=min && n<=max);
}
function validate(a:Action){
  ensure(a && typeof a==="object" && !Array.isArray(a));
  const fields=Object.keys(a).sort().join(",");
  switch(a.kind){
  case "open":ensure(fields==="kind,target");range(a.target,2,1000000);break;
  case "advance":ensure(fields==="kind,seconds");range(a.seconds,1,3600);break;
  case "withdraw":ensure(fields==="actor,kind");range(a.actor,0,4);break;
  case "settle":case "storm":ensure(fields==="farm,kind");range(a.farm,1,100000);break;
  case "yes":case "no":case "refund":case "back":
    range(a.farm,1,100000);range(a.actor,1,4);
    if(a.kind==="back"){ensure(fields==="actor,amount,farm,kind");range(a.amount,2,1000000)}
    else ensure(fields==="actor,farm,kind");
    break;
  default:throw Error("Invalid action or ledger");
  }
}
const hash=(...args:string[])=>createHash("sha256").update(JSON.stringify(args)).digest("hex");

async function createSimulation(){
  const {chain,accounts,as,contract,address}=await deploy();
  const users=accounts.slice(0,6);
  let time=0;
  async function execute({action:a}:Event):Promise<Receipt>{
    validate(a);
    const next=time+(a.kind==="advance"?a.seconds:1);
    await chain.provider.request({method:"evm_setNextBlockTimestamp",params:[epoch+next]});
    if(a.kind==="advance"){
      await chain.provider.request({method:"evm_mine"});
      time=next;
      return {kind:a.kind,time,gas:0};
    }
    const opts={gasLimit:900000};
    const actor="actor" in a?a.actor:a.kind==="storm"?5:0;
    const signer=users[actor];
    const lab=as(signer);
    let tx;
    switch(a.kind){
      case "open": tx=await lab.open(a.target,opts);break;
      case "back": tx=await lab.back(a.farm,{...opts,value:a.amount});break;
      case "yes":case "no":tx=await lab.vote(a.farm,a.kind==="yes",opts);break;
      case "storm":case "settle":case "refund":tx=await lab[a.kind](a.farm,opts);break;
      case "withdraw":tx=await lab.withdraw(opts);break;
    }
    const receipt=await tx.wait();
    ensure(receipt.status===1);
    time=next;
    return {kind:a.kind,time,gas:Number(receipt.gasUsed)};
  }
  async function state(){
    const farms=[];
    const count=Number(await contract.total());
    for(let i=count;i>=1;i--){
      const f=await contract.farms(i);
      const positions=await Promise.all(users.slice(1,5).map(async u=>({
        stake:Number(await contract.stake(i,u.address)),lastVote:Number(await contract.lastVote(i,u.address))
      })));
      farms.push({id:i,target:Number(f.target),raised:Number(f.raised),close:Number(f.close)-epoch,
        released:Number(f.released),support:Number(f.support),failed:Boolean(f.failed),positions});
    }
    const credits=await Promise.all(users.map(async u=>Number(await contract.credit(u.address))));
    const balance=Number(await chain.ethers.provider.getBalance(address));
    const escrow=Number(await contract.escrow());
    ensure(balance===credits.reduce((a,b)=>a+b,escrow));
    return {time,farms,credits,escrow,balance};
  }
  return {execute,state,close:()=>chain.close()};
}

export async function openLab(path:string){
  const db=new DatabaseSync(path,{timeout:1500});
  let machine:Awaited<ReturnType<typeof createSimulation>>|undefined;
  let head="fieldwork-1",height=0,broken=false;
  try{
    db.exec("PRAGMA synchronous=FULL; BEGIN IMMEDIATE");
    const id=db.prepare("PRAGMA application_id").get()!.application_id;
    const version=db.prepare("PRAGMA user_version").get()!.user_version;
    if(id===0 && version===0 && !db.prepare("SELECT 1 FROM sqlite_master").get()){
      db.exec(`CREATE TABLE journal(seq INTEGER PRIMARY KEY,request TEXT UNIQUE NOT NULL,
          body TEXT NOT NULL,result TEXT NOT NULL,digest TEXT NOT NULL) STRICT;
        CREATE TABLE meta(singleton INTEGER PRIMARY KEY CHECK(singleton=1),height INTEGER NOT NULL,head TEXT NOT NULL) STRICT;
        INSERT INTO meta VALUES(1,0,'fieldwork-1');
        PRAGMA application_id=1179206988; PRAGMA user_version=1`);
    }else ensure(id===1179206988 && version===1);
    ensure(db.prepare("PRAGMA quick_check").get()!.quick_check==="ok");
    const meta=db.prepare("SELECT * FROM meta WHERE singleton=1");
    function fresh(){
      const row=meta.get();
      ensure(!broken && row?.head===head && row.height===height);
    }
    async function restore(){
      machine=await createSimulation();
      head="fieldwork-1";height=0;
      for(const row of db.prepare("SELECT * FROM journal ORDER BY seq").iterate()){
        const {request,body,result,digest}=row as Record<string,string>;
        ensure(row.seq===height+1 && digest===hash(head,request,body,result));
        const receipt=await machine.execute(JSON.parse(body));
        ensure(JSON.stringify(receipt)===result);
        head=digest;height++;
      }
      fresh();
    }
    await restore();
    db.exec("COMMIT");
    let queue=Promise.resolve();
    function serial<T>(fn:()=>Promise<T>):Promise<T>{
      const next=queue.then(fn);
      queue=next.then(()=>{},()=>{});
      return next;
    }
    return {
      state(){return serial(async()=>{
        fresh();const current=await machine!.state();fresh();return current;
      });},
      write(request:string,input:Action):Promise<Receipt>{
        const action=structuredClone(input);
        return serial(async()=>{
          ensure(typeof request==="string" && /^[A-Za-z0-9_-]{8,80}$/.test(request));
          validate(action);
          db.exec("BEGIN IMMEDIATE");
          let touched=false;
          try{
            fresh();
            const old=db.prepare("SELECT body,result FROM journal WHERE request=?").get(request);
            if(old){
              ensure(JSON.stringify(JSON.parse(String(old.body)).action)===JSON.stringify(action));
              db.exec("COMMIT");
              return JSON.parse(String(old.result)) as Receipt;
            }
            const event:Event={action};

            const body=JSON.stringify(event);
            touched=true;
            const receipt=await machine!.execute(event);
            const result=JSON.stringify(receipt);
            const digest=hash(head,request,body,result);
            db.prepare("INSERT INTO journal VALUES(?,?,?,?,?)").run(height+1,request,body,result,digest);
            db.prepare("UPDATE meta SET height=?,head=? WHERE singleton=1").run(height+1,digest);
            db.exec("COMMIT");
            head=digest;height++;
            return receipt;
          }catch(error){
            if(db.isTransaction)db.exec("ROLLBACK");
            if(touched){
              try{await machine!.close();await restore();}
              catch(failure){broken=true;throw failure;}
            }
            throw error;
          }
        });
      },
      close(){return serial(async()=>{broken=true;db.close();await machine!.close();});}
    };
  }catch(error){
    if(db.isTransaction)db.exec("ROLLBACK");
    db.close();
    if(machine)await (machine as Awaited<ReturnType<typeof createSimulation>>).close();
    throw error;
  }
}
