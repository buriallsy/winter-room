import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
let now=5000, results, actions=[], stopped=0, nextCircle=null, stage=0;
globalThis.performance={now:()=>now};
globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
globalThis.window={devicePixelRatio:1,GestureMotion:{FingerCircleTracker:class{reset(){} add(){const r=nextCircle;nextCircle=null;return r;}}},Hands:class{setOptions(){} onResults(cb){results=cb;} async send(){}}};
globalThis.document={};
Object.defineProperty(globalThis,'navigator',{value:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){stopped++;}}]})}}});
const canvas={width:320,height:180,getBoundingClientRect:()=>({width:320,height:180}),getContext:()=>({clearRect(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){}})};
const video={pause(){},play:async()=>{},videoWidth:1280,videoHeight:720,readyState:2,currentTime:0};
const source=await readFile(new URL('./gestures.js',import.meta.url),'utf8');
const {createGestureController}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const allowed=action=>action==='lights'?stage>=1:action==='gifts'?stage>=2:action==='deer'?stage>=3:true;
const controller=createGestureController({video,overlay:canvas,canRecognize:allowed,onAction:a=>actions.push(a)});
await controller.start();assert.equal(controller.active,true);
function makeHand(open){
 const p=Array.from({length:21},()=>({x:.5,y:.7}));p[0]={x:.5,y:.9};p[9]={x:.5,y:.65};p[4]={x:.3,y:.5};
 for(const i of [8,12,16,20]){p[i-2]={x:.5,y:.6};p[i]={x:.5,y:open?.3:.6};}
 if(!open)p[4]={x:.5,y:.6};return p;
}
const frame=hands=>results({multiHandLandmarks:hands});
function hold(hands,ms){frame(hands);for(let t=0;t<ms;t+=100){now+=Math.min(100,ms-t);frame(hands);}}
function release(){frame([]);now+=400;frame([]);}
const pointing=makeHand(false);pointing[8]={x:.5,y:.3};pointing[4]={...pointing[8]};
nextCircle={direction:'clockwise'};frame([pointing]);hold([pointing],1300);assert.deepEqual(actions,['tree']);
stage=1;
// This plausible half-heart cannot skip ahead and cannot cause presents at the tree step.
const half=makeHand(false);
half[0]={x:.24,y:.71};half[9]={x:.28,y:.52};half[5]={x:.32,y:.51};half[6]={x:.33,y:.43};half[7]={x:.35,y:.42};half[8]={x:.38,y:.45};half[4]={x:.41,y:.59};
for(const i of [12,16,20]){half[i-2]={x:.27,y:.55};half[i]={x:.27,y:.60};}
hold([half],900);assert.deepEqual(actions,['tree']);
const fist=makeHand(false);hold([fist],600);assert.deepEqual(actions,['tree','lights']);hold([fist],1300);assert.equal(actions.length,2);
stage=2;release();hold([half],1000);assert.deepEqual(actions,['tree','lights']);
// One hand, a bent finger and duplicate nearby detections cannot trigger gifts.
release();const open=makeHand(true),right=open.map(p=>({...p,x:p.x+.3}));
hold([open],1000);assert.equal(actions.length,2);
release();const bent=right.map(p=>({...p}));bent[20]={...bent[18]};hold([open,bent],1000);assert.equal(actions.length,2);
release();const duplicate=open.map(p=>({...p,x:p.x+.08}));hold([open,duplicate],1000);assert.equal(actions.length,2);
// Interrupted tracking must restart the hold, including gaps between camera frames.
release();hold([open,right],400);frame([]);now+=100;hold([open,right],500);assert.equal(actions.length,2);
now+=500;frame([open,right]);hold([open,right],500);assert.equal(actions.length,2);
hold([open,right],400);assert.deepEqual(actions,['tree','lights','gifts']);
hold([open,right],1200);assert.equal(actions.length,3);
stage=3;release();hold([half],700);assert.deepEqual(actions,['tree','lights','gifts','deer']);
hold([half],1200);assert.equal(actions.length,4);
// Preserve two-hand hearts, portrait half hearts and reset/re-arm behavior.
release();const leftHeart=makeHand(false),rightHeart=makeHand(false);
leftHeart[0]={x:.34,y:.86};leftHeart[9]={x:.37,y:.64};rightHeart[0]={x:.66,y:.86};rightHeart[9]={x:.63,y:.64};
leftHeart[8]={x:.495,y:.39};rightHeart[8]={x:.505,y:.39};leftHeart[4]={x:.495,y:.55};rightHeart[4]={x:.505,y:.55};
hold([leftHeart,rightHeart],600);assert.equal(actions.at(-1),'deer');assert.equal(actions.length,5);
release();video.videoWidth=720;video.videoHeight=1280;const otherHalf=half.map(p=>({...p,x:1-p.x}));hold([otherHalf],700);assert.equal(actions.at(-1),'deer');assert.equal(actions.length,6);
controller.stop();assert.equal(stopped,1);assert.equal(controller.active,false);
console.log('Gesture stages, deliberate palms, tracking gaps, fists and hearts: PASS');
