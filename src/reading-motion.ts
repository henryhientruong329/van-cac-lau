export type SwipeStart={x:number;y:number;time:number};
export function deliberateSwipe(start:SwipeStart|null,end:{x:number;y:number;time:number},selected=false):number{
 if(!start||selected)return 0;const dx=end.x-start.x,dy=end.y-start.y,elapsed=end.time-start.time;
 return elapsed>=100&&elapsed<=1000&&Math.abs(dx)>=100&&Math.abs(dx)>Math.abs(dy)*1.8?(dx<0?1:-1):0;
}
export function createPageTurn(schedule:(fn:()=>void,ms:number)=>ReturnType<typeof setTimeout>=setTimeout,cancel:(id:ReturnType<typeof setTimeout>)=>void=clearTimeout){
 let locked=false;let timers:ReturnType<typeof setTimeout>[]=[];
 return {
  start(commit:()=>void,phase:(value:'leaving'|'entering'|'')=>void,reduced=false){if(locked)return false;locked=true;
   if(reduced){commit();phase('')}else{phase('leaving');timers.push(schedule(()=>{commit();phase('entering')},150))}
   timers.push(schedule(()=>{locked=false;phase('');timers=[]},reduced?400:560));return true;
  },
  reset(){timers.forEach(cancel);timers=[];locked=false}
 }
}
