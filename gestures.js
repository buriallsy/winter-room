// MediaPipe owns camera tracking; the surrounding page owns the scene stage.
// Actions: 'tree', 'lights', 'gifts', 'deer', 'reset'.
const MEDIAPIPE_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands/';

function loadScript(src, isReady) {
  if (isReady()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.crossOrigin = 'anonymous';
    script.onload = () => isReady() ? resolve() : reject(new Error('手势组件加载失败'));
    script.onerror = () => reject(new Error('手势组件加载失败，请检查网络'));
    document.head.appendChild(script);
  });
}

export function createGestureController({ video, overlay, onStatus = () => {}, onAction = () => {}, canRecognize = () => true }) {
  const ctx = overlay.getContext('2d');
  const bones = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
  let hands = null, stream = null, active = false, starting = false, mobileMode = false;
  let runId = 0, raf = 0, lastVideo = -1, busy = false, tracker = null;
  let fistStart = 0, fistFired = false, openStart = 0, openFired = false, openSamples = 0;
  let heartStart = 0, heartFired = false;
  let lastSeen = 0, lastAction = 0;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const resetRecognition = () => {
    fistStart = 0; fistFired = false; openStart = 0; openFired = false; openSamples = 0;
    heartStart = 0; heartFired = false;
    tracker?.reset();
  };
  const tell = (action, now) => {
    if (now - lastAction < 1000) return false;
    lastAction = now; onAction(action); return true;
  };
  function openHand(p) {
    // Normalized to each hand, works for left, right and rotated hands.
    const palm = Math.max(distance(p[0], p[9]), .025);
    const extended = [8, 12, 16, 20].filter(i =>
      distance(p[i], p[0]) > distance(p[i - 2], p[0]) + palm * .12
    ).length;
    return extended === 4 && distance(p[4], p[8]) > palm * .45;
  }
  function heartGesture(a, b) {
    // Two paired fingertips form a top and bottom point; normalize x for camera aspect.
    const aspect = (video.videoWidth && video.videoHeight) ? video.videoWidth / video.videoHeight : 1;
    const gap = (p, q) => Math.hypot((p.x - q.x) * aspect, p.y - q.y);
    const palm = Math.max((gap(a[0], a[9]) + gap(b[0], b[9])) / 2, .04);
    const topY = (a[8].y + b[8].y) / 2;
    const bottomY = (a[4].y + b[4].y) / 2;
    const topX = (a[8].x + b[8].x) / 2;
    const bottomX = (a[4].x + b[4].x) / 2;
    return gap(a[8], b[8]) < palm * .6 && gap(a[4], b[4]) < palm * .6 &&
      (bottomY - topY) > palm * .18 && (bottomY - topY) < palm * 2.3 &&
      Math.abs(topX - bottomX) * aspect < palm * .8 &&
      gap(a[0], b[0]) > palm * .45 && gap(a[4], a[8]) > palm * .35 &&
      gap(b[4], b[8]) > palm * .35;
  }
  function halfHeartGesture(p) {
    // Without face tracking, the upper camera area is a practical approximation
    // for a hand beside the face; the finger shape distinguishes it from a pinch.
    const aspect = (video.videoWidth && video.videoHeight) ? video.videoWidth / video.videoHeight : 1;
    const gap = (a,b) => Math.hypot((a.x-b.x)*aspect,a.y-b.y);
    const palm = Math.max(gap(p[0],p[9]),.04);
    const thumbGap = gap(p[4],p[8])/palm;
    const folded = [12,16,20].filter(i => gap(p[i],p[0]) < gap(p[i-2],p[0])+palm*.12).length;
    return p[5].y < .68 && p[8].y < .62 &&
      thumbGap > .48 && thumbGap < 1.8 &&
      p[4].y > p[8].y+palm*.08 && p[8].y < p[5].y-palm*.08 &&
      gap(p[8],p[5]) < palm*.95 && folded >= 2;
  }
  function drawHands(found) {
    const bounds = overlay.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(bounds.width * ratio));
    const height = Math.max(1, Math.round(bounds.height * ratio));
    if (overlay.width !== width || overlay.height !== height) {
      overlay.width = width; overlay.height = height;
    }
    ctx.clearRect(0, 0, width, height);
    if (!video.videoWidth || !video.videoHeight) return;
    // Match the centered, mirrored video using its actual fit mode.
    const sourceW = video.videoWidth, sourceH = video.videoHeight;
    const fit = window.getComputedStyle?.(video)?.objectFit;
    const scale = (fit === 'cover' ? Math.max : Math.min)(width / sourceW, height / sourceH);
    const drawW = sourceW * scale, drawH = sourceH * scale;
    const offsetX = (width - drawW) / 2, offsetY = (height - drawH) / 2;
    const point = p => ({ x: offsetX + (1 - p.x) * drawW, y: offsetY + p.y * drawH });
    ctx.save();
    ctx.strokeStyle = 'rgba(255,241,212,.8)';
    ctx.fillStyle = '#fff5e2';
    ctx.lineWidth = Math.max(1, 1.4 * ratio);
    for (const points of found) {
      for (const [a, b] of bones) {
        const first = point(points[a]), second = point(points[b]);
        ctx.beginPath(); ctx.moveTo(first.x, first.y); ctx.lineTo(second.x, second.y); ctx.stroke();
      }
      for (const p of points) {
        const pos = point(p);
        ctx.beginPath(); ctx.arc(pos.x, pos.y, 2.2 * ratio, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  function processHands(result) {
    if (!active) return;
    const now = performance.now();
    const found = result.multiHandLandmarks || [];
    drawHands(found);
    if (!found.length) {
      // A missing frame breaks a pending hold; a short tracking dropout must
      // not count toward a continuous open-hand gesture.
      openStart = 0; openSamples = 0; heartStart = 0; fistStart = 0;
      if (now - lastSeen > (mobileMode ? 1000 : 350)) resetRecognition();
      return;
    }
    if (lastSeen && now - lastSeen > (mobileMode ? 1000 : 350)) resetRecognition();
    lastSeen = now;
    const singleHeart = found.length === 1 && halfHeartGesture(found[0]);
    const heart = canRecognize('deer') && ((found.length >= 2 && heartGesture(found[0], found[1])) || singleHeart);
    if (heart) {
      if (!heartStart) heartStart = now;
      if (!heartFired && now - heartStart >= (singleHeart ? 650 : 450) && tell('deer', now)) heartFired = true;
      openStart = 0; openFired = false; openSamples = 0; fistStart = 0; fistFired = false; tracker?.reset();
      return;
    }
    heartStart = 0; heartFired = false;
    // Either open palm works; heart gestures are checked first.
    const anyOpen = canRecognize('gifts') && found.some(openHand);
    if (anyOpen) {
      if (!openStart) openStart = now;
      openSamples++;
      if (!openFired && openSamples >= 3 && now - openStart >= 800 && tell('gifts', now)) openFired = true;
      fistStart = 0; fistFired = false; tracker?.reset();
      return;
    }
    openStart = 0; openFired = false; openSamples = 0;
    const p = found[0];
    const palm = Math.max(distance(p[0], p[9]), .04);
    // A fist needs a curled index and at least two other curled fingers. This
    // separates it from pointing or touching the thumb and index together.
    const folded = i => distance(p[i], p[0]) <= distance(p[i - 2], p[0]) + palm * .08;
    const fist = folded(8) && [12, 16, 20].filter(folded).length >= 2 &&
      distance(p[8], p[5]) < palm * 1.05 && Math.min(distance(p[4], p[8]), distance(p[4], p[12])) < palm * .70;
    if (fist && canRecognize('lights')) {
      if (!fistStart) fistStart = now;
      if (!fistFired && now - fistStart >= 500 && tell('lights', now)) fistFired = true;
      tracker?.reset();
      return;
    }
    fistStart = 0; fistFired = false;
    // Trace circles only while the index finger is extended.
    if (!folded(8)) {
      const result = tracker?.add(1 - p[8].x, p[8].y, now);
      if (result) tell(result.direction === 'clockwise' ? 'tree' : 'reset', now);
    } else tracker?.reset();
  }
  function stop() {
    active = false; starting = false; runId++;
    cancelAnimationFrame(raf); raf = 0;
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null; video.pause(); video.srcObject = null;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    resetRecognition(); lastVideo = -1;
  }
  async function start() {
    if (active || starting) return;
    starting = true;
    const thisRun = ++runId;
    onStatus('正在加载手势识别…');
    try {
      await Promise.all([
        loadScript('./gesture_motion.js?v=winter-performance-20261201', () => !!window.GestureMotion),
        loadScript(`${MEDIAPIPE_ROOT}hands.js`, () => !!window.Hands),
      ]);
      if (thisRun !== runId) return;
      tracker = new window.GestureMotion.FingerCircleTracker();
      mobileMode = window.matchMedia?.('(hover: none), (pointer: coarse)')?.matches ?? false;
      if (!hands) {
        hands = new window.Hands({ locateFile: file => MEDIAPIPE_ROOT + file });
        hands.onResults(processHands);
      }
      let maxHands = mobileMode && !canRecognize('deer') ? 1 : 2;
      hands.setOptions({ maxNumHands: maxHands, modelComplexity: mobileMode ? 0 : 1, minDetectionConfidence: .55, minTrackingConfidence: .55 });
      // Keep the camera's full field of view. Only the input sent to the hand
      // model is downsampled, with the original aspect ratio unchanged.
      const inputCanvas = mobileMode ? document.createElement('canvas') : null;
      const inputContext = inputCanvas?.getContext('2d', { alpha: false });
      let lastInferenceStart = -Infinity, lastInferenceEnd = -Infinity;
      const portraitCamera = window.matchMedia?.('(max-width: 650px) and (orientation: portrait)')?.matches ?? false;
      const acquired = await navigator.mediaDevices.getUserMedia({
        video: portraitCamera ? { facingMode: 'user' } : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
      });
      if (thisRun !== runId) { acquired.getTracks().forEach(track => track.stop()); return; }
      stream = acquired; video.srcObject = stream; await video.play();
      if (thisRun !== runId) return;
      active = true; starting = false; lastAction = 0;
      onStatus('摄像头已开启，食指画圈召唤圣诞树');
      const loop = async () => {
        if (!active || thisRun !== runId) return;
        const now = performance.now();
        if (mobileMode && (now - lastInferenceStart < 67 || now - lastInferenceEnd < 35)) {
          raf = requestAnimationFrame(loop); return;
        }
        if (!busy && video.readyState >= 2 && video.currentTime !== lastVideo) {
          busy = true; lastVideo = video.currentTime; lastInferenceStart = now;
          const desiredHands = mobileMode && !canRecognize('deer') ? 1 : 2;
          if (desiredHands !== maxHands) { maxHands = desiredHands; hands.setOptions({ maxNumHands: maxHands }); }
          let input = video;
          try {
            if (inputContext && video.videoWidth && video.videoHeight) {
              const scale = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight));
              const width = Math.max(1, Math.round(video.videoWidth * scale)), height = Math.max(1, Math.round(video.videoHeight * scale));
              if (inputCanvas.width !== width || inputCanvas.height !== height) { inputCanvas.width = width; inputCanvas.height = height; }
              inputContext.drawImage(video, 0, 0, width, height); input = inputCanvas;
            }
            await hands.send({ image: input });
          } catch (error) {
            if (active && thisRun === runId) {
              stop(); onStatus('手势识别失败，请检查网络后重试');
              console.warn('Hand tracking failed:', error);
            }
          } finally { busy = false; lastInferenceEnd = performance.now(); }
        }
        if (active && thisRun === runId) raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    } catch (error) {
      if (thisRun !== runId) return;
      stop();
      const message = error?.name === 'NotAllowedError' ? '请允许浏览器使用摄像头' :
        error?.name === 'NotFoundError' ? '没有找到摄像头' : (error?.message || '摄像头启动失败');
      onStatus(message);
      throw error;
    }
  }
  return { start, stop, get active() { return active; } };
}
