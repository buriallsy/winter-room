import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {FingerCircleTracker}=createRequire(import.meta.url)('./gesture_motion.js');
for(const fps of [8,10,12,15,20]) for(const sign of [-1,1]){
  const tracker=new FingerCircleTracker();let result=null;
  for(let i=0;i<=Math.round(fps*.9);i++){
    const angle=sign*i/(fps*.9)*2*Math.PI;
    result=tracker.add(.5+.13*Math.cos(angle),.5+.13*Math.sin(angle),1000+i*1000/fps)||result;
  }
  assert.equal(result?.direction,sign>0?'clockwise':'counterclockwise',`circle at ${fps}fps`);
}
for(const kind of ['line','jitter']){
  const tracker=new FingerCircleTracker();let result=null;
  for(let i=0;i<25;i++){
    const x=kind==='line'?.1+i*.015:.5+.015*Math.sin(i*2),y=kind==='line'?.3+i*.01:.5+.012*Math.cos(i*3);
    result=tracker.add(x,y,1000+i*100)||result;
  }
  assert.equal(result,null,`${kind} is not a circle`);
}
console.log('Circle recognition at lower frame rates and false-positive checks: PASS');
