type Farm={
  id:number,target:number,raised:number,close:number,released:number,support:number,failed:boolean,
  positions:{stake:number,lastVote:number}[]
}

// The next action mines one second after the latest snapshot.
export function review(f:Farm,time:number,actor:number){
  const next=time+1,round=f.released+1,end=f.close+90*round
  const phase=f.failed?'Stopped':f.released===2?'Complete':next<f.close?'Funding':
    f.raised<f.target||next>=end?'Settlement':'Vote '+round
  const position=f.positions[actor-1]
  const remaining=position.stake*(2-f.released)/2
  const refund=f.failed?remaining:0
  const canVote=phase.startsWith('Vote')&&position.stake>0&&position.lastVote!==round
  // All stakes are even. Use the first even value strictly over half.
  const needed=Math.max(0,2*(Math.floor(f.target/4)+1)-f.support)
  const outstanding=f.positions.filter(p=>p.lastVote!==round).reduce((sum,p)=>sum+p.stake,0)
  return {phase,remaining,refund,canVote,needed,outstanding,
    slots:Math.max(0,(phase==='Funding'?f.close:end)-next),
    priority:refund>0||canVote||phase==='Settlement'}
}
