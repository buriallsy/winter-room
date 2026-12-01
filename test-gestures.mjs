import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
let now = 5000, scheduled, results, actions = [], stopped = 0, nextCircle = null;
globalThis.performance = { now: () => now };
globalThis.requestAnimationFrame = fn => { scheduled = fn; return 1; };
globalThis.cancelAnimationFrame = () => {};
globalThis.window = { devicePixelRatio: 1, GestureMotion: { FingerCircleTracker: class { reset() {} add() { const result=nextCircle;nextCircle=null;return result; } } }, Hands: class { setOptions() {} onResults(cb) { results = cb; } async send() {} } };
globalThis.document = {};
Object.defineProperty(globalThis, 'navigator', {value:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){stopped++}}]})}}});
const canvas = {width:320,height:180,getBoundingClientRect:()=>({width:320,height:180}),getContext:()=>({ clearRect(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){} })};
const video = {pause(){}, play:async()=>{}, videoWidth:1280,videoHeight:720,readyState:2,currentTime:0};
const source = await readFile(new URL('./gestures.js', import.meta.url),'utf8');
const { createGestureController } = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const controller = createGestureController({video,overlay:canvas,onAction:a=>actions.push(a)});
await controller.start();
assert.equal(controller.active,true);
function makeHand(open) {
 let p = Array.from({length:21},()=>({x:.5,y:.7}));
 p[0] = {x:.5,y:.9};p[9]={x:.5,y:.65};p[4]={x:.3,y:.5};
 for(const i of [8,12,16,20]) { p[i-2]={x:.5,y:.6};p[i]={x:.5,y:open?.3:.6}; }
 if(!open) p[4] = {x:.5,y:.6};
 return p;
}
// An extended index draws the tree; keeping it raised or touching the thumb
// does not trigger lights, even after the normal action cooldown expires.
const pointing=makeHand(false);pointing[8]={x:.5,y:.3};pointing[4]={...pointing[8]};
nextCircle={direction:'clockwise'};results({multiHandLandmarks:[pointing]});
now+=1300;results({multiHandLandmarks:[pointing]});now+=700;results({multiHandLandmarks:[pointing]});
assert.deepEqual(actions,['tree']);
// A deliberate fist held half a second lights the tree exactly once.
const fist=makeHand(false);
results({multiHandLandmarks:[fist]});now+=250;results({multiHandLandmarks:[fist]});assert.deepEqual(actions,['tree']);
now+=300;results({multiHandLandmarks:[fist]});assert.deepEqual(actions,['tree','lights']);
now+=1200;results({multiHandLandmarks:[fist]});assert.deepEqual(actions,['tree','lights']);
now+=1500;
const open=makeHand(true);
const openRight = open.map(p => ({...p, x:p.x+.3}));
results({multiHandLandmarks:[open,openRight]});now+=500;results({multiHandLandmarks:[open,openRight]});
assert.deepEqual(actions,['tree','lights','gifts']);
now+=700;results({multiHandLandmarks:[open,openRight]});
assert.equal(actions.length,3);
const heartLeft = makeHand(false), heartRight = makeHand(false);
heartLeft[0] = {x:.34,y:.86}; heartLeft[9] = {x:.37,y:.64};
heartRight[0] = {x:.66,y:.86}; heartRight[9] = {x:.63,y:.64};
heartLeft[8] = {x:.495,y:.39}; heartRight[8] = {x:.505,y:.39};
heartLeft[4] = {x:.495,y:.55}; heartRight[4] = {x:.505,y:.55};
now+=1000;results({multiHandLandmarks:[heartLeft,heartRight]});
now+=300;results({multiHandLandmarks:[heartLeft,heartRight]});
assert.deepEqual(actions,['tree','lights','gifts']);
now+=200;results({multiHandLandmarks:[heartLeft,heartRight]});
assert.deepEqual(actions,['tree','lights','gifts','deer']);
now+=2000;results({multiHandLandmarks:[heartLeft,heartRight]});
assert.equal(actions.length,4);
results({multiHandLandmarks:[]});now+=400;results({multiHandLandmarks:[]});
now+=1000;results({multiHandLandmarks:[heartLeft,heartRight]});
now+=500;results({multiHandLandmarks:[heartLeft,heartRight]});
assert.deepEqual(actions,['tree','lights','gifts','deer','deer']);
// A single curved index and separated thumb in the upper camera area make half a heart.
const half=makeHand(false);
half[0]={x:.24,y:.71};half[9]={x:.28,y:.52};half[5]={x:.32,y:.51};
half[6]={x:.33,y:.43};half[7]={x:.35,y:.42};half[8]={x:.38,y:.45};half[4]={x:.41,y:.59};
for(const i of [12,16,20]){half[i-2]={x:.27,y:.55};half[i]={x:.27,y:.60};}
results({multiHandLandmarks:[]});now+=400;results({multiHandLandmarks:[]});
now+=1000;results({multiHandLandmarks:[half]});now+=700;results({multiHandLandmarks:[half]});
assert.deepEqual(actions,['tree','lights','gifts','deer','deer','deer']);
now+=1000;results({multiHandLandmarks:[half]});assert.equal(actions.length,6);
// The same shape held low in frame must not be treated as beside the face.
results({multiHandLandmarks:[]});now+=400;results({multiHandLandmarks:[]});
const low=half.map(p=>({...p,y:p.y+.28}));
now+=1000;results({multiHandLandmarks:[low]});now+=500;results({multiHandLandmarks:[low]});assert.equal(actions.length,6);
// Portrait camera and the opposite hand should recognize the same pose.
results({multiHandLandmarks:[]});now+=400;results({multiHandLandmarks:[]});
video.videoWidth=720;video.videoHeight=1280;
const otherHalf=half.map(p=>({...p,x:1-p.x}));
now+=1000;results({multiHandLandmarks:[otherHalf]});now+=700;results({multiHandLandmarks:[otherHalf]});assert.equal(actions.length,7);assert.equal(actions.at(-1),'deer');
// Pinching with an extended index, including near the face, is not a fist.
results({multiHandLandmarks:[]});now+=400;results({multiHandLandmarks:[]});
const upperPinch=makeHand(false);upperPinch[8]={x:.5,y:.3};upperPinch[4]={...upperPinch[8]};
now+=1000;results({multiHandLandmarks:[upperPinch]});now+=700;results({multiHandLandmarks:[upperPinch]});assert.equal(actions.length,7);
controller.stop();assert.equal(stopped,1);assert.equal(controller.active,false);
console.log('gesture lifecycle, circle/fist separation, open hands and one/two-hand hearts: PASS');
