// The room owns scene state; this panel only reads and updates its public layout.
export function createSceneEditor(room) {
  const root = document.querySelector('#scene-editor');
  if (!root || typeof room.getLayout !== 'function' || typeof room.setLayout !== 'function') return;

  const key = 'winter-room-layout-v4';
  const previousKey = 'winter-room-layout-v3';
  const objects = ['bookshelf', 'rightWindow', 'plant', 'sofa', 'tree'];
  const clone = value => JSON.parse(JSON.stringify(value));
  const defaults = clone(room.getLayout());
  const objectSelect = root.querySelector('#editor-object');
  const positionPanel = root.querySelector('#editor-position');
  const cameraPanel = root.querySelector('#editor-camera');
  const exportArea = root.querySelector('#editor-export-area');
  const exportText = root.querySelector('#editor-export');
  const copyStatus = root.querySelector('#editor-copy-status');
  const axes = Object.fromEntries(['x','y','z'].map(axis => [axis, {
    range: root.querySelector(`#editor-${axis}-range`),
    number: root.querySelector(`#editor-${axis}-number`)
  }]));
  const fov = {range: root.querySelector('#editor-fov-range'), number: root.querySelector('#editor-fov-number')};

  function sanitized(raw) {
    const result = clone(defaults);
    if (!raw || typeof raw !== 'object') return result;
    for (const name of objects) for (const axis of ['x','y','z']) {
      const value = raw[name]?.[axis], base = defaults[name]?.[axis];
      const maxChange = axis === 'y' ? 5 : 10;
      if (typeof value === 'number' && Number.isFinite(value) && typeof base === 'number')
        result[name][axis] = Math.min(base + maxChange, Math.max(base - maxChange, value));
    }
    if (typeof raw.camera?.fovOffset === 'number' && Number.isFinite(raw.camera.fovOffset))
      result.camera.fovOffset = Math.min(25, Math.max(-18, raw.camera.fovOffset));
    return result;
  }
  let layout = clone(defaults);
  try {
    const stored = localStorage.getItem(key);
    if (stored) layout = sanitized(JSON.parse(stored));
    else {
      const previous = localStorage.getItem(previousKey);
      if (previous) {
        const migrated = JSON.parse(previous);
        if (Number.isFinite(migrated.rightWindow?.z)) migrated.rightWindow.z += .65;
        layout = sanitized(migrated);
        localStorage.setItem(key, JSON.stringify(layout));
      }
    }
  } catch { /* Unavailable storage should not prevent editing. */ }
  room.setLayout(clone(layout));

  function persist() {
    try { localStorage.setItem(key, JSON.stringify(layout)); } catch { /* Controls still work for this visit. */ }
  }
  function sync() {
    const selected = objectSelect.value;
    const editingCamera = selected === 'camera';
    positionPanel.hidden = editingCamera;
    cameraPanel.hidden = !editingCamera;
    if (editingCamera) {
      fov.range.value = fov.number.value = layout.camera.fovOffset;
    } else {
      for (const axis of ['x','y','z']) {
        const value = layout[selected][axis], base = defaults[selected][axis];
        const span = axis === 'y' ? 2 : 4;
        axes[axis].range.min = String(Math.min(base - span, value));
        axes[axis].range.max = String(Math.max(base + span, value));
        axes[axis].range.value = axes[axis].number.value = Number(value.toFixed(2));
      }
    }
    exportText.value = JSON.stringify(layout, null, 2);
  }
  function update() {
    layout = sanitized(layout);
    room.setLayout(clone(layout));
    persist();
    sync();
  }
  for (const axis of ['x','y','z']) for (const control of [axes[axis].range, axes[axis].number]) {
    control.addEventListener(control.type === 'number' ? 'change' : 'input', () => {
      if (control.value.trim() === '' || !Number.isFinite(Number(control.value))) return;
      layout[objectSelect.value][axis] = Number(control.value);
      update();
    });
  }
  for (const control of [fov.range, fov.number]) control.addEventListener(control.type === 'number' ? 'change' : 'input', () => {
    if (control.value.trim() === '' || !Number.isFinite(Number(control.value))) return;
    layout.camera.fovOffset = Number(control.value);
    update();
  });
  objectSelect.addEventListener('change', sync);
  root.querySelector('#editor-reset').addEventListener('click', () => {
    layout = clone(defaults);
    update();
  });
  root.querySelector('#editor-export-toggle').addEventListener('click', () => {
    exportArea.hidden = !exportArea.hidden;
    copyStatus.textContent = '';
    sync();
  });
  root.querySelector('#editor-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(exportText.value);
      copyStatus.textContent = '位置数据已复制。';
    } catch {
      exportText.focus(); exportText.select();
      copyStatus.textContent = '已选中数据，请手动复制。';
    }
  });
  // After opening the editor, dragging remains available when the panel is
  // collapsed so the scene is unobstructed, until the user turns it off.
  const canvas = document.querySelector('#room');
  const dragOption = root.querySelector('#editor-drag-option');
  const dragToggle = root.querySelector('#editor-drag-enabled');
  const canDrag = canvas && ['beginDrag', 'dragTo', 'endDrag'].every(name => typeof room[name] === 'function');
  if (!canDrag) {
    dragOption.hidden = true;
    root.querySelector('.editor-lead').textContent = '选择物件，用滑杆或数字细调；树尚未出现时可先点下方“圣诞树”。调整会自动保存在当前浏览器。';
  } else {
    let draggingPointer = null, editingStarted = false;
    const summary = root.querySelector('summary');
    function enabled() { return editingStarted && dragToggle.checked; }
    function finishDrag() { if (draggingPointer !== null) room.endDrag(); draggingPointer = null; }
    function updateDragMode() {
      canvas.classList.toggle('editor-drag-enabled', enabled());
      summary.textContent = !root.open && enabled() ? '调整场景 · 拖动中' : '调整场景';
      if (!enabled()) finishDrag();
    }
    root.addEventListener('toggle', () => { if (root.open) editingStarted = true; updateDragMode(); });
    dragToggle.addEventListener('change', updateDragMode);
    canvas.addEventListener('pointerdown', event => {
      if (!enabled() || draggingPointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
      const selected = room.beginDrag(event.clientX, event.clientY);
      if (!objects.includes(selected)) return;
      draggingPointer = event.pointerId;
      objectSelect.value = selected;
      try { canvas.setPointerCapture(event.pointerId); } catch { /* Still draggable while the pointer remains on the canvas. */ }
      event.preventDefault();
      sync();
    });
    canvas.addEventListener('pointermove', event => {
      if (draggingPointer !== event.pointerId) return;
      const next = room.dragTo(event.clientX, event.clientY);
      if (next) { layout = sanitized(next); update(); }
      event.preventDefault();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, event => {
      if (draggingPointer === event.pointerId) finishDrag();
    });
    updateDragMode();
  }
  sync();
}
