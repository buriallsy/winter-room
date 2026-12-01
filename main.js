import * as THREE from './three.module.js';
import { createRoom } from './room.js?v=winter-mobile-camera-gift-20261201';
import { createGestureController } from './gestures.js?v=winter-camera-palm-20261201';
import { createSceneEditor } from './editor.js?v=winter-wider-windows-20261201';

const roomCanvas = document.querySelector('#room');
const status = document.querySelector('#status');
const hint = document.querySelector('#hint');
const buttons = Array.from(document.querySelectorAll('[data-stage]'));
const cameraPanel = document.querySelector('#camera-panel');
const cameraToggle = document.querySelector('#camera-toggle');
const instructions = document.querySelector('#gesture-help');
let room;
try {
  room = createRoom(THREE, roomCanvas);
} catch (error) {
  console.error(error);
  status.textContent = '场景无法加载，请尝试使用支持 WebGL 的浏览器。';
}
if (room) createSceneEditor(room);
let stage = 0;
const hints = ['从一棵圣诞树开始吧', '圣诞树已出现，接下来点亮它', '灯光亮了，再放上一些礼物', '礼物到了，召唤小鹿和小猫来作伴', '圣诞布置完成了'];
function setStage(next) {
  stage = Math.max(0, Math.min(4, next));
  room?.setStage(stage);
  buttons.forEach(button => {
    const selected = Number(button.dataset.stage) <= stage;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  hint.textContent = hints[stage];
}
buttons.forEach(button => button.addEventListener('click', () => setStage(Number(button.dataset.stage))));
document.querySelector('#reset').addEventListener('click', () => setStage(0));
setStage(0);
let cameraStarting = false;
// Gesture actions only advance from their corresponding previous step.
const canGesture = action => action === 'lights' ? stage >= 1 :
  action === 'gifts' ? stage === 2 : action === 'deer' ? stage >= 3 : true;
const gestures = createGestureController({
  canRecognize: canGesture,
  video: document.querySelector('#webcam'),
  overlay: document.querySelector('#overlay'),
  onStatus: text => {
    status.textContent = text;
    cameraPanel.classList.toggle('is-active', gestures.active);
    if (!gestures.active && !cameraStarting) cameraToggle.textContent = '开启手势';
  },
  onAction: action => {
    if (!canGesture(action)) return;
    if (action === 'tree') setStage(Math.max(stage, 1));
    if (action === 'lights') setStage(Math.max(stage, 2));
    if (action === 'gifts') setStage(Math.max(stage, 3));
    if (action === 'deer') setStage(4);
    if (action === 'reset') setStage(0);
  }
});
function stopCamera() {
  gestures.stop(); cameraStarting = false; cameraPanel.classList.remove('is-active');
  cameraToggle.textContent = '开启手势'; cameraToggle.disabled = false;
  status.textContent = '点击按钮装点房间，或者开启摄像头使用手势。';
}
cameraToggle.addEventListener('click', async () => {
  if (gestures.active || cameraStarting) { stopCamera(); return; }
  cameraStarting = true; cameraToggle.disabled = true;
  instructions.textContent = '画圈：树 · 握拳：灯 · 单手或双手张开保持片刻：礼物 · 脸旁单手半心或双手比心：小鹿和小猫';
  try { await gestures.start(); if (gestures.active) cameraToggle.textContent = '关闭手势'; }
  catch { cameraPanel.classList.remove('is-active'); }
  finally { cameraStarting = false; cameraToggle.disabled = false; cameraToggle.textContent = gestures.active ? '关闭手势' : '开启手势'; }
});
document.querySelector('#camera-close').addEventListener('click', stopCamera);
window.addEventListener('resize', () => room?.resize());
const roomSizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => room?.resize()) : null;
roomSizeObserver?.observe(roomCanvas);
window.addEventListener('pagehide', () => { roomSizeObserver?.disconnect(); gestures.stop(); room?.dispose(); });

// Touch and U share one interface toggle without interrupting the camera.
const uiToggle = document.querySelector('#ui-toggle');
function toggleInterface() {
  const hidden = document.body.classList.toggle('ui-hidden');
  uiToggle.setAttribute('aria-expanded', String(!hidden));
  uiToggle.textContent = hidden ? '控制' : '收起';
  if (hidden && document.activeElement?.closest?.('.header, .intro, .controls, .scene-editor, .camera')) document.activeElement.blur();
}
uiToggle.addEventListener('click', toggleInterface);
window.addEventListener('keydown', event => {
  if (event.key.toLowerCase() !== 'u' || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
  toggleInterface();
});
