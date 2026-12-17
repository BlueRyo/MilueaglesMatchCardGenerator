import { Canvas, FabricImage, Textbox } from 'fabric';
import './style.css';

const backgroundFiles = import.meta.glob('../Assets/backgrounds/*.{jpg,jpeg,png,webp}', {
  eager: true,
  query: '?inline',
  import: 'default',
});
const backgrounds = Object.entries(backgroundFiles)
  .map(([path, url]) => ({ name: path.split('/').pop(), url }))
  .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
const initialBackground = backgrounds.find(({ name }) => name === 'template.jpg') ?? backgrounds[0];

const ART_WIDTH = 960;
const ART_HEIGHT = 540;
const OUTPUT_SCALE = 2;
const UPLOADED_BACKGROUND = '__uploaded_background__';
const TEAM = '美樂鷹';
const FONT = 'Microsoft JhengHei';

const $ = (id) => document.getElementById(id);
const opponentInput = $('opponent');
const showTeamInput = $('show-team');
const dateInput = $('game-date');
const hourInput = $('game-hour');
const minuteInput = $('game-minute');
const showDateInput = $('show-date');
const showTimeInput = $('show-time');
const backgroundSelect = $('background');
const backgroundUpload = $('background-upload');
const fontSelect = $('font-family');
const fontUpload = $('font-upload');
const statusMessage = $('status-message');
const downloadButton = $('download');
const previewStage = document.querySelector('.preview-stage');

const styles = {
  match: { fontFamily: FONT, color: '#d5cd7c', bold: true, italic: false, outline: true, outlineColor: '#ffffff', outlineWidth: 15, fontSize: 116, width: 1240 },
  date: { fontFamily: FONT, color: '#4262ae', bold: true, italic: false, outline: true, outlineColor: '#ffffff', outlineWidth: 10, fontSize: 72, width: 800 },
  time: { fontFamily: FONT, color: '#4262ae', bold: true, italic: false, outline: true, outlineColor: '#ffffff', outlineWidth: 10, fontSize: 72, width: 800 },
};

let activeStyle = 'match';
let canvas;
let textObjects;
let ready = false;
let currentBackground = initialBackground?.name;
let backgroundRequest = 0;
let uploadedBackground;
let uploadedFontCount = 0;

for (const { name } of backgrounds) backgroundSelect.add(new Option(name, name));
if (currentBackground) backgroundSelect.value = currentBackground;
else backgroundSelect.add(new Option('資料夾內沒有圖片', ''));
backgroundSelect.disabled = backgrounds.length === 0;

function matchupText() {
  const opponent = opponentInput.value.trim() || '對手隊名';
  if (!showTeamInput.checked) return opponent;
  const first = document.querySelector('input[name="batting"]:checked').value === 'first';
  return first ? `${TEAM} vs ${opponent}` : `${opponent} vs ${TEAM}`;
}

function dateText() {
  const date = dateInput.value;
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : 'YYYY-MM-DD';
}

function timeText() {
  const hour = hourInput.value;
  const minute = minuteInput.value;
  return /^(?:[01]\d|2[0-3])$/.test(hour) && /^(?:[0-5][05])$/.test(minute)
    ? `${hour}:${minute}`
    : 'HH:MM';
}

function setStatus(message, error = false) {
  statusMessage.textContent = message;
  document.querySelector('.canvas-status').classList.toggle('error', error);
}

function applyStyle(key) {
  if (!ready) return;
  const style = styles[key];
  const object = textObjects[key];
  object.set({
    fontFamily: style.fontFamily,
    fill: style.color,
    fontWeight: style.bold ? 'bold' : 'normal',
    fontStyle: style.italic ? 'italic' : 'normal',
    stroke: style.outline ? style.outlineColor : null,
    strokeWidth: style.outline ? style.outlineWidth / OUTPUT_SCALE : 0,
    fontSize: style.fontSize / OUTPUT_SCALE,
    width: style.width / OUTPUT_SCALE,
  });
  constrainObject(object);
  canvas.requestRenderAll();
}

function updateContent() {
  $('match-summary').textContent = matchupText();
  if (!ready) return;
  textObjects.match.set('text', matchupText());
  textObjects.date.set('text', dateText());
  textObjects.time.set('text', timeText());
  constrainObject(textObjects.match);
  constrainObject(textObjects.date);
  constrainObject(textObjects.time);
  canvas.requestRenderAll();
}

function updateVisibility(key, visible) {
  const fields = key === 'date' ? [dateInput] : [hourInput, minuteInput];
  for (const field of fields) field.required = visible;
  if (!ready) return;
  const object = textObjects[key];
  if (!visible && canvas.getActiveObject() === object) canvas.discardActiveObject();
  object.set({ visible, evented: visible });
  canvas.requestRenderAll();
}

function showStyleControls(key) {
  activeStyle = key;
  const style = styles[key];
  for (const tab of document.querySelectorAll('.style-tab')) {
    const selected = tab.dataset.target === key;
    tab.classList.toggle('active', selected);
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  $('style-controls').setAttribute('aria-labelledby', `tab-${key}`);
  fontSelect.value = style.fontFamily;
  $('text-color').value = style.color;
  $('bold').checked = style.bold;
  $('italic').checked = style.italic;
  $('outline').checked = style.outline;
  $('outline-color').value = style.outlineColor;
  $('outline-color').disabled = !style.outline;
  $('outline-width').value = style.outlineWidth;
  $('outline-width').disabled = !style.outline;
  $('font-size').value = style.fontSize;
  $('box-width').value = style.width;
  if (ready) {
    if (textObjects[key].visible) canvas.setActiveObject(textObjects[key]);
    else canvas.discardActiveObject();
    canvas.requestRenderAll();
  }
}

function constrainObject(object) {
  const width = object.getScaledWidth();
  const height = object.getScaledHeight();
  object.set({
    left: Math.max(0, Math.min(object.left, ART_WIDTH - width)),
    top: Math.max(0, Math.min(object.top, ART_HEIGHT - height)),
  });
  object.setCoords();
}

function resizePreview() {
  if (!canvas) return;
  const width = Math.min(previewStage.clientWidth, ART_WIDTH);
  canvas.setDimensions({ width, height: width * ART_HEIGHT / ART_WIDTH }, { cssOnly: true });
}

function makeTextbox(text, options) {
  const object = new Textbox(text, {
    ...options,
    fontFamily: FONT,
    originX: 'left',
    originY: 'top',
    textAlign: 'center',
    paintFirst: 'stroke',
    strokeLineJoin: 'round',
    editable: false,
    lockRotation: true,
    lockScalingY: true,
    transparentCorners: false,
    cornerColor: '#e6bd76',
    cornerStrokeColor: '#071c3d',
    borderColor: '#e6bd76',
    cornerStyle: 'circle',
    cornerSize: 13,
  });
  object.setControlsVisibility({ tl: false, tr: false, bl: false, br: false, mt: false, mb: false, mtr: false });
  return object;
}

async function loadBackground(background) {
  const image = await FabricImage.fromURL(background.url);
  if (!image.width || !image.height) throw new Error('圖片尺寸無效');
  image.set({
    left: 0,
    top: 0,
    originX: 'left',
    originY: 'top',
    scaleX: ART_WIDTH / image.width,
    scaleY: ART_HEIGHT / image.height,
    selectable: false,
    evented: false,
  });
  return image;
}

async function switchBackground(background) {
  if (!background || !ready) return false;
  const request = ++backgroundRequest;
  downloadButton.disabled = true;
  setStatus('正在更換底圖…');
  try {
    const image = await loadBackground(background);
    if (request !== backgroundRequest) return false;
    canvas.backgroundImage = image;
    currentBackground = background.value ?? background.name;
    canvas.requestRenderAll();
    setStatus(`已切換底圖：${background.name}`);
    return true;
  } catch (error) {
    if (request !== backgroundRequest) return false;
    console.error(error);
    backgroundSelect.value = currentBackground;
    setStatus('底圖載入失敗，請選擇其他圖片', true);
    return false;
  } finally {
    if (request === backgroundRequest) downloadButton.disabled = false;
  }
}

backgroundSelect.addEventListener('change', () => {
  const background = backgroundSelect.value === UPLOADED_BACKGROUND
    ? uploadedBackground
    : backgrounds.find(({ name }) => name === backgroundSelect.value);
  switchBackground(background);
});

backgroundUpload.addEventListener('change', async () => {
  const file = backgroundUpload.files?.[0];
  if (!file) return;
  backgroundUpload.value = '';
  if (!/\.(?:jpe?g|png|webp)$/i.test(file.name) || (file.type && !/^image\/(?:jpeg|png|webp)$/.test(file.type))) {
    setStatus('請選擇 JPG、PNG 或 WebP 圖片', true);
    return;
  }
  const candidate = { name: file.name, url: URL.createObjectURL(file), value: UPLOADED_BACKGROUND };
  const accepted = await switchBackground(candidate);
  if (!accepted) {
    URL.revokeObjectURL(candidate.url);
    return;
  }
  if (uploadedBackground) URL.revokeObjectURL(uploadedBackground.url);
  uploadedBackground = candidate;
  const option = backgroundSelect.querySelector(`option[value="${UPLOADED_BACKGROUND}"]`);
  if (option) option.textContent = `自行上傳：${file.name}`;
  else backgroundSelect.add(new Option(`自行上傳：${file.name}`, UPLOADED_BACKGROUND));
  backgroundSelect.value = UPLOADED_BACKGROUND;
});

async function initCanvas() {
  try {
    if (!initialBackground) throw new Error('Assets/backgrounds 資料夾內沒有圖片');
    canvas = new Canvas('card-canvas', {
      width: ART_WIDTH,
      height: ART_HEIGHT,
      selection: false,
      preserveObjectStacking: true,
    });
    canvas.backgroundImage = await loadBackground(initialBackground);
    textObjects = {
      match: makeTextbox(matchupText(), { left: 210, top: 101, width: 620, fontSize: 58 }),
      date: makeTextbox(dateText(), { left: 10, top: 214, width: 400, fontSize: 36 }),
      time: makeTextbox(timeText(), { left: 10, top: 264, width: 400, fontSize: 36 }),
    };
    canvas.add(textObjects.match, textObjects.date, textObjects.time);
    ready = true;
    applyStyle('match');
    applyStyle('date');
    applyStyle('time');
    updateVisibility('date', showDateInput.checked);
    updateVisibility('time', showTimeInput.checked);
    showStyleControls('match');
    canvas.on('selection:created', ({ selected }) => {
      const key = Object.keys(textObjects).find((name) => selected?.[0] === textObjects[name]);
      if (key) showStyleControls(key);
    });
    canvas.on('selection:updated', ({ selected }) => {
      const key = Object.keys(textObjects).find((name) => selected?.[0] === textObjects[name]);
      if (key) showStyleControls(key);
    });
    canvas.on('object:moving', ({ target }) => constrainObject(target));
    canvas.on('object:modified', ({ target }) => {
      constrainObject(target);
      const key = Object.keys(textObjects).find((name) => target === textObjects[name]);
      if (key) {
        styles[key].width = Math.round(target.width * OUTPUT_SCALE);
        if (key === activeStyle) $('box-width').value = styles[key].width;
      }
    });
    new ResizeObserver(resizePreview).observe(previewStage);
    resizePreview();
    downloadButton.disabled = false;
    backgroundUpload.disabled = false;
    setStatus('底圖已載入，拖曳文字可調整位置');
  } catch (error) {
    console.error(error);
    setStatus('底圖載入失敗，請重新整理頁面', true);
  }
}

opponentInput.addEventListener('input', updateContent);
dateInput.addEventListener('input', updateContent);
for (let hour = 0; hour < 24; hour++) hourInput.add(new Option(String(hour).padStart(2, '0'), String(hour).padStart(2, '0')));
for (let minute = 0; minute < 60; minute += 5) minuteInput.add(new Option(String(minute).padStart(2, '0'), String(minute).padStart(2, '0')));
hourInput.addEventListener('change', updateContent);
minuteInput.addEventListener('change', updateContent);
showDateInput.addEventListener('change', () => updateVisibility('date', showDateInput.checked));
showTimeInput.addEventListener('change', () => updateVisibility('time', showTimeInput.checked));
for (const input of document.querySelectorAll('input[name="batting"]')) input.addEventListener('change', updateContent);
function updateTeamVisibility() {
  for (const input of document.querySelectorAll('input[name="batting"]')) input.disabled = !showTeamInput.checked;
  updateContent();
}
showTeamInput.addEventListener('change', updateTeamVisibility);
updateTeamVisibility();
for (const tab of document.querySelectorAll('.style-tab')) tab.addEventListener('click', () => showStyleControls(tab.dataset.target));

fontSelect.addEventListener('change', () => {
  styles[activeStyle].fontFamily = fontSelect.value;
  applyStyle(activeStyle);
});

fontUpload.addEventListener('change', async () => {
  const file = fontUpload.files?.[0];
  if (!file) return;
  fontUpload.value = '';
  if (!/\.(?:ttf|otf|woff2?)$/i.test(file.name)) {
    setStatus('請選擇 TTF、OTF、WOFF 或 WOFF2 字型檔', true);
    return;
  }
  const targetStyle = activeStyle;
  const family = `CardUploadedFont${++uploadedFontCount}`;
  const url = URL.createObjectURL(file);
  setStatus(`正在載入字體：${file.name}`);
  try {
    const face = new FontFace(family, `url("${url}")`);
    await face.load();
    document.fonts.add(face);
    fontSelect.add(new Option(`自訂：${file.name}`, family));
    styles[targetStyle].fontFamily = family;
    applyStyle(targetStyle);
    if (activeStyle === targetStyle) fontSelect.value = family;
    setStatus(`已載入字體：${file.name}`);
  } catch (error) {
    console.error(error);
    setStatus('字體載入失敗，請選擇其他字型檔', true);
  } finally {
    URL.revokeObjectURL(url);
  }
});

const styleInputs = {
  'text-color': ['color', (value) => value],
  bold: ['bold', (value) => value],
  italic: ['italic', (value) => value],
  outline: ['outline', (value) => value],
  'outline-color': ['outlineColor', (value) => value],
  'outline-width': ['outlineWidth', (value) => Math.max(1, Math.min(40, Number(value) || 1))],
  'font-size': ['fontSize', (value) => Math.max(24, Math.min(180, Number(value) || 24))],
  'box-width': ['width', (value) => Math.max(240, Math.min(1840, Number(value) || 240))],
};
for (const [id, [property, convert]] of Object.entries(styleInputs)) {
  const input = $(id);
  input.addEventListener('input', () => {
    styles[activeStyle][property] = convert(input.type === 'checkbox' ? input.checked : input.value);
    $('outline-color').disabled = !styles[activeStyle].outline;
    $('outline-width').disabled = !styles[activeStyle].outline;
    applyStyle(activeStyle);
  });
  if (input.type === 'number') input.addEventListener('change', () => { input.value = styles[activeStyle][property]; });
}

downloadButton.addEventListener('click', () => {
  if (!opponentInput.value.trim()) { opponentInput.focus(); opponentInput.reportValidity(); setStatus('請先輸入對手隊名', true); return; }
  for (const [visible, fields, message] of [
    [showDateInput.checked, [dateInput], '請先選擇比賽日期'],
    [showTimeInput.checked, [hourInput, minuteInput], '請先選擇比賽時間'],
  ]) {
    if (!visible) continue;
    for (const field of fields) {
      if (!field.checkValidity()) { field.focus(); field.reportValidity(); setStatus(message, true); return; }
    }
  }
  if (!ready) return;
  const selected = canvas.getActiveObject();
  canvas.discardActiveObject();
  canvas.renderAll();
  try {
    const link = document.createElement('a');
    link.href = canvas.toDataURL({ format: 'png', multiplier: OUTPUT_SCALE, enableRetinaScaling: false });
    const safeOpponent = opponentInput.value.trim().replace(/[\\/:*?"<>|]/g, '').slice(0, 24);
    const datePart = showDateInput.checked && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.value) ? `_${dateInput.value}` : '';
    const timePart = showTimeInput.checked && /^(?:[01]\d|2[0-3])$/.test(hourInput.value) && /^(?:[0-5][05])$/.test(minuteInput.value)
      ? `_${hourInput.value}-${minuteInput.value}` : '';
    const matchPart = showTeamInput.checked ? `美樂鷹_vs_${safeOpponent}` : safeOpponent;
    link.download = `${matchPart}${datePart}${timePart}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    setStatus('資訊卡已下載（1920 × 1080 PNG）');
  } catch (error) {
    console.error(error);
    setStatus('圖片下載失敗，請重試', true);
  } finally {
    if (selected) canvas.setActiveObject(selected);
    canvas.requestRenderAll();
  }
});

initCanvas();
