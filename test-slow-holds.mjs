import {readFile} from 'node:fs/promises';import assert from 'node:assert/strict';
let now=5000,result,actions=[];
globalThis.performance={now:()=>now};globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
globalThis.window={devicePixelRatio:1,matchMedia:()=>({matches:true}),GestureMotion:{FingerCircleTracker:class{reset(){}add(){}}},Hands:class{setOptions(){}onResults(fn){result=fn;}}};
globalThis.document={createElement:()=>({getContext:()=>({drawImage(){}})})};
Object.defineProperty(globalThis,'navigator',{value:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[]})}}});
const overlay={width:90,height:160,getBoundingClientRect:()=>({width:90,height:160}),getContext:()=>({clearRect(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){}})};
const video={pause(){},play:async()=>{},videoWidth:720,videoHeight:1280};const source=await readFile(new URL('./gestures.js',import.meta.url),'utf8');
const {createGestureController}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const controller=createGestureController({video,overlay,onAction:a=>actions.push(a)});await controller.start();
const p=Array.from({length:21},()=>({x:.5,y:.7}));p[0]={x:.5,y:.9};p[9]={x:.5,y:.65};p[4]={x:.3,y:.5};for(const i of [8,12,16,20]){p[i-2]={x:.5,y:.6};p[i]={x:.5,y:.3};}
function frame(hands){result({multiHandLandmarks:hands});}
frame([p]);now+=500;frame([p]);assert.deepEqual(actions,[],'two sparse observations cannot trigger');
now+=500;frame([p]);assert.deepEqual(actions,['gifts'],'three consistent observations can trigger despite slow frames');
controller.stop();console.log('Sparse mobile gesture observations and anti-mistrigger: PASS');
