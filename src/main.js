import * as THREE from 'three';
import './style.css';
import { createLearningExperience } from './learning/learning.js';
import { createClassroomStudents } from './classroom/classroom_students.js';
import { createOutdoorView } from './classroom/outdoor_view.js';
import { ClassroomNetwork } from './network/classroom_network.js';
import { RemotePlayerManager, sanitizeAppearance } from './characters/vendor/character_system.js';

const touchControls = window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 || innerWidth <= 760;
const host = document.querySelector('#scene');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#c9ded5');
scene.fog = new THREE.Fog('#c9ded5', 15, 34);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 60);
camera.position.set(0, 1.65, 6.45);
const cctvPosition = new THREE.Vector3(5.15, 3.86, 5.95);
const cctvTarget = new THREE.Vector3(0, 1.15, -0.45);
const cctvDirection = new THREE.Vector3().subVectors(cctvTarget, cctvPosition).normalize();
const cctvBaseYaw = Math.atan2(cctvDirection.x, -cctvDirection.z);
const cctvBasePitch = Math.atan2(cctvDirection.y, Math.hypot(cctvDirection.x, cctvDirection.z));
const cctvLookTarget = new THREE.Vector3();
const cctvPointers = new Map();
let cctvYawOffset = 0;
let cctvPitchOffset = 0;
let cctvFov = 84;
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
host.append(renderer.domElement);

scene.add(new THREE.HemisphereLight('#f4f7e9', '#82968d', 2.2));
const sun = new THREE.DirectionalLight('#fff0cf', 1.5);
sun.position.set(-4, 8, 5);
scene.add(sun);

const mats = {
  wall: new THREE.MeshLambertMaterial({ color: '#eadfc8' }),
  floor: new THREE.MeshLambertMaterial({ color: '#b9815d' }),
  wood: new THREE.MeshLambertMaterial({ color: '#9d6346' }),
  woodLight: new THREE.MeshLambertMaterial({ color: '#c18a61' }),
  metal: new THREE.MeshLambertMaterial({ color: '#667a71' }),
  board: new THREE.MeshLambertMaterial({ color: '#354d48' }),
  bookCover: new THREE.MeshLambertMaterial({ color: '#a9664e' }),
  bookPage: new THREE.MeshLambertMaterial({ color: '#f0e6cf' }),
  trim: new THREE.MeshLambertMaterial({ color: '#f3ead7' }),
  glass: new THREE.MeshLambertMaterial({ color: '#c5e3dd', transparent: true, opacity: 0.28, depthWrite: false }),
  door: new THREE.MeshLambertMaterial({ color: '#895a40' }),
  doorPanel: new THREE.MeshLambertMaterial({ color: '#a87554' }),
  doorFrame: new THREE.MeshLambertMaterial({ color: '#e8dcc4' }),
  brass: new THREE.MeshLambertMaterial({ color: '#c59a55' }),
  lampHousing: new THREE.MeshLambertMaterial({ color: '#d5d8cb' }),
  lampPanel: new THREE.MeshBasicMaterial({ color: '#f7f0d5' }),
};
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const addBox = (name, x, y, z, sx, sy, sz, material, interactive = false) => {
  const mesh = new THREE.Mesh(boxGeo, material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.userData.interactive = interactive;
  scene.add(mesh);
  return mesh;
};

// One compact, enclosed classroom. Flat lighting and shared box geometry keep it inexpensive.
addBox('floor', 0, -0.12, 0, 12, 0.24, 14, mats.floor);
addBox('back wall', 0, 2.2, -7, 12, 4.4, 0.22, mats.wall);
addBox('left wall below windows', -6, 0.9, 0, 0.22, 1.8, 14, mats.wall);
addBox('left wall above windows', -6, 3.94, 0, 0.22, 0.92, 14, mats.wall);
for (const [z, length] of [[-6.34, 1.32], [-2.75, 1.15], [0.75, 1.15], [5.34, 3.32]]) {
  addBox('left wall between windows', -6, 2.65, z, 0.22, 1.65, length, mats.wall);
}
addBox('right wall', 6, 2.2, 0, 0.22, 4.4, 14, mats.wall);
addBox('front wall left', -4.3, 2.2, 7, 3.4, 4.4, 0.22, mats.wall);
addBox('front wall right', 4.3, 2.2, 7, 3.4, 4.4, 0.22, mats.wall);
addBox('ceiling', 0, 4.42, 0, 12, 0.16, 14, mats.trim);
for (const x of [-2.8, 2.8]) {
  for (const z of [-4.2, 0, 4.2]) {
    addBox('ceiling lamp housing', x, 4.29, z, 1.75, 0.12, 0.5, mats.lampHousing);
    addBox('ceiling lamp diffuser', x, 4.22, z, 1.53, 0.025, 0.32, mats.lampPanel);
  }
}

// Windows along the left side.
for (let z = -4.5; z <= 2.5; z += 3.5) {
  addBox('window', -5.86, 2.65, z, 0.04, 1.65, 2.35, mats.glass);
  addBox('window sill', -5.72, 1.78, z, 0.36, 0.1, 2.5, mats.trim);
  addBox('window divider', -5.81, 2.65, z, 0.12, 1.75, 0.07, mats.trim);
}
const outdoorView = createOutdoorView(scene);

// The split front wall leaves a proper single-door opening instead of a wide gap.
addBox('entry wall left', -1.75, 2.2, 7, 1.7, 4.4, 0.22, mats.wall);
addBox('entry wall right', 1.75, 2.2, 7, 1.7, 4.4, 0.22, mats.wall);
addBox('entry wall header', 0, 3.38, 7, 1.8, 2.04, 0.22, mats.wall);
addBox('door frame left', -0.88, 1.22, 6.88, 0.12, 2.44, 0.24, mats.doorFrame);
addBox('door frame right', 0.88, 1.22, 6.88, 0.12, 2.44, 0.24, mats.doorFrame);
addBox('door frame top', 0, 2.44, 6.88, 1.88, 0.14, 0.24, mats.doorFrame);
const entryDoor = new THREE.Group();
entryDoor.position.set(-0.82, 0, 6.94);
entryDoor.rotation.y = 0.12; // Rest slightly ajar until a student enters.
const doorLeaf = new THREE.Mesh(boxGeo, mats.door);
doorLeaf.position.set(0.8, 1.18, 0);
doorLeaf.scale.set(1.6, 2.36, 0.12);
entryDoor.add(doorLeaf);
const upperDoorPanel = new THREE.Mesh(boxGeo, mats.doorPanel);
upperDoorPanel.position.set(0.8, 1.67, -0.067);
upperDoorPanel.scale.set(1.28, 0.76, 0.018);
entryDoor.add(upperDoorPanel);
const lowerDoorPanel = new THREE.Mesh(boxGeo, mats.doorPanel);
lowerDoorPanel.position.set(0.8, 0.64, -0.067);
lowerDoorPanel.scale.set(1.28, 0.78, 0.018);
entryDoor.add(lowerDoorPanel);
const doorHandle = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mats.brass);
doorHandle.position.set(1.43, 1.1, -0.1);
entryDoor.add(doorHandle);
scene.add(entryDoor);

// Front teaching wall and a single usable board.
addBox('board frame', 0, 2.55, -6.78, 4.9, 1.8, 0.16, mats.wood);
const board = addBox('whiteboard', 0, 2.55, -6.66, 4.55, 1.48, 0.05, mats.board, true);
// The teacher's station sits to the right of the board when viewed from the class.
const studentChairs = [{ x: 4.9, z: -5.75, yaw: Math.PI }];
const studentSeats = [];
addBox('teacher desk top', 4.9, 0.92, -4.7, 1.5, 0.15, 0.85, mats.woodLight);
for (const x of [4.3, 5.5]) for (const z of [-5, -4.4]) addBox('teacher desk leg', x, 0.43, z, 0.09, 0.85, 0.09, mats.metal);
addBox('teacher chair seat', 4.9, 0.48, -5.75, 0.78, 0.1, 0.68, mats.wood);
addBox('teacher chair back', 4.9, 0.88, -6.05, 0.78, 0.72, 0.1, mats.wood);
for (const dx of [-0.31, 0.31]) for (const z of [-6, -5.5]) addBox('teacher chair leg', 4.9 + dx, 0.24, z, 0.055, 0.48, 0.055, mats.metal);

// Five rows of four student desks, facing the board.
const books = [];
for (const z of [-4.3, -2.15, 0, 2.15, 4.3]) {
  for (const x of [-3.3, -1.1, 1.1, 3.3]) {
    addBox('student desk', x, 0.83, z, 1.55, 0.12, 0.85, mats.woodLight);
    for (const dx of [-0.62, 0.62]) for (const dz of [-0.3, 0.3]) addBox('desk leg', x + dx, 0.42, z + dz, 0.07, 0.78, 0.07, mats.metal);
    addBox('textbook cover', x, 0.92, z + 0.12, 0.4, 0.045, 0.3, mats.bookCover);
    books.push(addBox('textbook', x, 0.947, z + 0.12, 0.36, 0.012, 0.27, mats.bookPage, true));
    const seatZ = z + 0.78;
    addBox('student chair seat', x, 0.48, seatZ, 0.74, 0.1, 0.62, mats.wood);
    addBox('student chair back', x, 0.88, z + 1.08, 0.74, 0.72, 0.1, mats.wood);
    for (const dx of [-0.29, 0.29]) for (const dz of [0.53, 1.02]) addBox('chair leg', x + dx, 0.24, z + dz, 0.055, 0.48, 0.055, mats.metal);
    const seat = { x, z: seatZ, yaw: 0 };
    studentChairs.push(seat);
    studentSeats.push(seat);
  }
}

const classroomStudents = createClassroomStudents(scene, studentSeats, entryDoor);
const network = new ClassroomNetwork();
const remotePlayers = new RemotePlayerManager({ scale: 0.09 });
scene.add(remotePlayers.group);
let networkRole = null;
let lastNetworkPublish = 0;
let remoteClassroomState = null;

// Treat desks, legs, and chair parts as solid obstacles for the walking player.
const playerRadius = 0.28;
const furnitureColliders = scene.children
  .filter((object) => /(?:student desk|desk leg|student chair|teacher desk|teacher chair)/.test(object.name))
  .map((object) => ({
    minX: object.position.x - object.scale.x / 2,
    maxX: object.position.x + object.scale.x / 2,
    minZ: object.position.z - object.scale.z / 2,
    maxZ: object.position.z + object.scale.z / 2,
    minY: object.position.y - object.scale.y / 2,
    maxY: object.position.y + object.scale.y / 2,
  }))
  .filter((box) => box.minY < 1.65 && box.maxY > 0);
function canWalkTo(x, z) {
  return !furnitureColliders.some((box) => {
    const closestX = THREE.MathUtils.clamp(x, box.minX, box.maxX);
    const closestZ = THREE.MathUtils.clamp(z, box.minZ, box.maxZ);
    return (x - closestX) ** 2 + (z - closestZ) ** 2 < playerRadius ** 2;
  });
}

// The same free-form canvas is shown in the interaction window and on the classroom board.
const boardCanvas = document.querySelector('#board-canvas');
const boardContext = boardCanvas.getContext('2d', { willReadFrequently: false });
const boardColor = '#354d48';
const boardTexture = new THREE.CanvasTexture(boardCanvas);
boardTexture.colorSpace = THREE.SRGBColorSpace;
boardTexture.minFilter = THREE.LinearFilter;
const boardSurface = new THREE.Mesh(new THREE.PlaneGeometry(4.36, 1.34), new THREE.MeshBasicMaterial({ map: boardTexture }));
boardSurface.position.set(0, 2.55, -6.625); scene.add(boardSurface);
function refreshBoardTexture() { boardTexture.needsUpdate = true; }
function fillBoard() { boardContext.fillStyle = boardColor; boardContext.fillRect(0, 0, boardCanvas.width, boardCanvas.height); refreshBoardTexture(); }
function applyBoardSnapshot(data) {
  if (!data || typeof data !== 'string' || !data.startsWith('data:image/')) return;
  const image = new Image();
  image.onload = () => { boardContext.drawImage(image, 0, 0, boardCanvas.width, boardCanvas.height); refreshBoardTexture(); };
  image.src = data;
}
fillBoard();
const savedBoard = localStorage.getItem('kelas-board-drawing');
if (savedBoard) {
  const savedImage = new Image();
  savedImage.onload = () => { boardContext.drawImage(savedImage, 0, 0, boardCanvas.width, boardCanvas.height); refreshBoardTexture(); };
  savedImage.src = savedBoard;
}
let activeColor = '#f4f1df';
let erasing = false;
let drawing = false;
let previousPoint = null;
function canvasPoint(event) {
  const rect = boardCanvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * boardCanvas.width / rect.width, y: (event.clientY - rect.top) * boardCanvas.height / rect.height };
}
boardCanvas.addEventListener('pointerdown', (event) => {
  drawing = true; boardCanvas.setPointerCapture(event.pointerId);
  previousPoint = canvasPoint(event);
  boardContext.beginPath(); boardContext.arc(previousPoint.x, previousPoint.y, 3.5, 0, Math.PI * 2);
  boardContext.fillStyle = erasing ? boardColor : activeColor; boardContext.fill(); refreshBoardTexture();
});
boardCanvas.addEventListener('pointermove', (event) => {
  if (!drawing) return;
  const point = canvasPoint(event);
  boardContext.beginPath(); boardContext.moveTo(previousPoint.x, previousPoint.y); boardContext.lineTo(point.x, point.y);
  boardContext.lineWidth = erasing ? 25 : 7; boardContext.lineCap = 'round'; boardContext.lineJoin = 'round';
  boardContext.strokeStyle = erasing ? boardColor : activeColor; boardContext.stroke(); previousPoint = point; refreshBoardTexture();
});
function finishDrawing() {
  if (!drawing) return;
  drawing = false; previousPoint = null;
  try { const snapshot = boardCanvas.toDataURL('image/webp', 0.82); localStorage.setItem('kelas-board-drawing', snapshot); network.publishBoard(snapshot); } catch { /* Storage may be disabled or full. */ }
}
boardCanvas.addEventListener('pointerup', finishDrawing);
boardCanvas.addEventListener('pointercancel', finishDrawing);
for (const swatch of document.querySelectorAll('.swatch')) {
  swatch.addEventListener('click', () => {
    activeColor = swatch.dataset.color; erasing = false;
    document.querySelectorAll('.swatch').forEach((button) => button.classList.toggle('is-active', button === swatch));
    document.querySelector('#eraser').setAttribute('aria-pressed', 'false');
  });
}
document.querySelector('#eraser').addEventListener('click', (event) => {
  erasing = !erasing; event.currentTarget.setAttribute('aria-pressed', String(erasing));
  document.querySelectorAll('.swatch').forEach((button) => button.classList.remove('is-active'));
});
document.querySelector('#clear-board').addEventListener('click', () => { fillBoard(); localStorage.removeItem('kelas-board-drawing'); network.publishBoard(boardCanvas.toDataURL('image/webp', 0.82)); });

const keys = new Set();
const start = document.querySelector('#start');
const controlsLabel = document.querySelector('#controls-label');
const hint = document.querySelector('#hint');
const hintLabel = document.querySelector('#hint-label');
const hintKey = document.querySelector('#hint-key');
const moveStick = document.querySelector('#move-stick');
const stickKnob = document.querySelector('#stick-knob');
const jumpButton = document.querySelector('#jump-button');
const addStudentButton = document.querySelector('#add-student');
const viewToggle = document.querySelector('#view-toggle');
const cctvHelp = document.querySelector('#cctv-help');
const lobbyStatus = document.querySelector('#lobby-status');
const roomBadge = document.querySelector('#room-badge');
const createClassButton = document.querySelector('#create-class');
const joinClassForm = document.querySelector('#join-class');
const classCodeInput = document.querySelector('#class-code');
const modal = document.querySelector('#board-modal');
const readerModal = document.querySelector('#reader-modal');
let gameStarted = false;
let cctvMode = false;
let savedPlayerCamera = null;
let savedPlayerYaw = 0;
let savedPlayerPitch = 0;
let joystickX = 0;
let joystickY = 0;
let joystickPointerId = null;
let jumpStartedAt = null;
let jumpOffset = 0;
let nextJumpAt = 0;
let lookPointerId = null;
let lastLookX = 0;
let lastLookY = 0;
if (touchControls) {
  controlsLabel.innerHTML = '<span>joystick bergerak</span><i></i><span>geser layar untuk melihat</span><i></i><kbd>V</kbd><span>kamera CCTV</span>';
  hintKey.textContent = 'TAP';
}
const playerControlsMarkup = controlsLabel.innerHTML;
document.querySelector('#close-board').addEventListener('click', closeBoard);
function syncPlayingState() {
  const playing = touchControls ? gameStarted : document.pointerLockElement === renderer.domElement;
  start.hidden = gameStarted;
  moveStick.hidden = !touchControls || !gameStarted || cctvMode || !modal.hidden || !readerModal.hidden;
  jumpButton.hidden = !touchControls || !gameStarted || cctvMode || !modal.hidden || !readerModal.hidden;
  addStudentButton.hidden = !gameStarted || networkRole === 'cctv' || !modal.hidden || !readerModal.hidden;
  viewToggle.hidden = !gameStarted || networkRole === 'cctv' || !modal.hidden || !readerModal.hidden;
  viewToggle.textContent = cctvMode ? 'Kembali ke pemain' : 'Kamera CCTV';
  viewToggle.setAttribute('aria-pressed', String(cctvMode));
  controlsLabel.innerHTML = cctvMode
    ? (touchControls ? '<span>geser untuk menoleh</span><i></i><span>cubit untuk zoom</span>' : '<span>seret untuk menoleh</span><i></i><span>scroll untuk zoom</span><i></i><kbd>V</kbd><span>kembali</span>')
    : playerControlsMarkup;
  cctvHelp.hidden = !cctvMode || !modal.hidden || !readerModal.hidden;
  cctvHelp.textContent = touchControls ? 'Geser untuk menoleh · cubit untuk zoom' : 'Seret untuk menoleh · scroll untuk zoom';
  document.body.classList.toggle('cctv-mode', cctvMode);
  document.body.classList.toggle('playing', playing && !cctvMode && modal.hidden && readerModal.hidden);
}
function setCctvMode(enabled) {
  if (networkRole === 'cctv') return;
  if (!gameStarted || !modal.hidden || !readerModal.hidden || enabled === cctvMode) return;
  if (enabled) {
    stopJump();
    savedPlayerCamera = camera.position.clone();
    savedPlayerYaw = yaw;
    savedPlayerPitch = pitch;
    cctvMode = true;
    keys.clear();
    resetJoystick();
    if (!touchControls) document.exitPointerLock?.();
  } else {
    cctvMode = false;
    if (savedPlayerCamera) camera.position.copy(savedPlayerCamera);
    yaw = savedPlayerYaw;
    pitch = savedPlayerPitch;
  }
  camera.fov = cctvMode ? cctvFov : 72;
  camera.updateProjectionMatrix();
  syncPlayingState();
  if (!touchControls && !cctvMode) renderer.domElement.requestPointerLock?.();
}
function turnCctv(dx, dy) {
  cctvYawOffset = THREE.MathUtils.clamp(cctvYawOffset - dx * 0.0035, -0.72, 0.72);
  const pitch = THREE.MathUtils.clamp(cctvBasePitch + cctvPitchOffset - dy * 0.003, -1.08, 0.08);
  cctvPitchOffset = pitch - cctvBasePitch;
}
function zoomCctv(distanceFactor) {
  cctvFov = THREE.MathUtils.clamp(cctvFov * distanceFactor, 42, 100);
  if (cctvMode) {
    camera.fov = cctvFov;
    camera.updateProjectionMatrix();
  }
}
function onCctvPointerDown(event) {
  if (!cctvMode || !gameStarted || !modal.hidden || !readerModal.hidden) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  cctvPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  renderer.domElement.setPointerCapture(event.pointerId);
  document.body.classList.add('cctv-drag');
}
function onCctvPointerMove(event) {
  const previous = cctvPointers.get(event.pointerId);
  if (!cctvMode || !previous) return;
  event.preventDefault();
  if (cctvPointers.size === 1) {
    turnCctv(event.clientX - previous.x, event.clientY - previous.y);
  } else {
    const [otherId, otherPrevious] = [...cctvPointers.entries()].find(([id]) => id !== event.pointerId) || [];
    if (otherPrevious) {
      const oldDistance = Math.hypot(previous.x - otherPrevious.x, previous.y - otherPrevious.y);
      const newDistance = Math.hypot(event.clientX - otherPrevious.x, event.clientY - otherPrevious.y);
      if (oldDistance > 0 && newDistance > 0) zoomCctv(oldDistance / newDistance);
      turnCctv((event.clientX - previous.x) * 0.5, (event.clientY - previous.y) * 0.5);
    }
  }
  cctvPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
}
function onCctvPointerEnd(event) {
  cctvPointers.delete(event.pointerId);
  if (!cctvPointers.size) document.body.classList.remove('cctv-drag');
}
renderer.domElement.addEventListener('pointerdown', onCctvPointerDown);
renderer.domElement.addEventListener('pointermove', onCctvPointerMove);
renderer.domElement.addEventListener('pointerup', onCctvPointerEnd);
renderer.domElement.addEventListener('pointercancel', onCctvPointerEnd);
renderer.domElement.addEventListener('lostpointercapture', onCctvPointerEnd);
renderer.domElement.addEventListener('wheel', (event) => {
  if (!cctvMode) return;
  event.preventDefault();
  zoomCctv(Math.exp(event.deltaY * 0.001));
}, { passive: false });
viewToggle.addEventListener('click', (event) => {
  event.preventDefault();
  event.stopPropagation();
  setCctvMode(!cctvMode);
});
function resumeGame() {
  if (touchControls) {
    gameStarted = true;
    syncPlayingState();
  } else {
    gameStarted = true;
    syncPlayingState();
    renderer.domElement.requestPointerLock?.();
  }
}
const learning = createLearningExperience({
  modal: readerModal,
  onOpen() {
    keys.clear();
    document.exitPointerLock?.();
    syncPlayingState();
  },
  onClose() {
    keys.clear();
    resumeGame();
  },
});
function closeBoard() { modal.hidden = true; keys.clear(); resumeGame(); }
function begin() {
  if (touchControls) {
    gameStarted = true;
    syncPlayingState();
  } else {
    gameStarted = true;
    syncPlayingState();
    renderer.domElement.requestPointerLock?.();
  }
}
function enterNetworkRoom(message) {
  networkRole = message.role;
  gameStarted = true;
  cctvMode = networkRole === 'cctv';
  roomBadge.hidden = false;
  roomBadge.textContent = networkRole === 'teacher' ? `GURU · KODE ${message.code}` : `CCTV · KELAS ${message.code}`;
  start.hidden = true;
  if (message.board) applyBoardSnapshot(message.board);
  if (message.state) applyTeacherSnapshot(message.state);
  if (networkRole === 'cctv') { cctvYawOffset = 0; cctvPitchOffset = 0; cctvFov = 84; }
  syncPlayingState();
}
network.addEventListener('room_joined', event => enterNetworkRoom(event.detail));
network.addEventListener('teacher_state', event => applyTeacherSnapshot(event.detail.state));
network.addEventListener('board_snapshot', event => applyBoardSnapshot(event.detail.data));
network.addEventListener('peer_presence', event => {
  if (networkRole === 'teacher') lobbyStatus.textContent = event.detail.peers?.cctv ? 'CCTV terhubung dan sedang melihat kelas.' : `Menunggu CCTV bergabung · kode ${network.code}`;
});
network.addEventListener('error', event => { lobbyStatus.textContent = event.detail.message; start.hidden = false; });
network.addEventListener('disconnect', () => { if (networkRole) lobbyStatus.textContent = 'Koneksi terputus. Mencoba menyambungkan kembali…'; });
network.addEventListener('room_closed', () => { networkRole = null; gameStarted = false; cctvMode = false; roomBadge.hidden = true; start.hidden = false; lobbyStatus.textContent = 'Kelas ditutup karena guru terputus.'; syncPlayingState(); });
createClassButton.addEventListener('click', () => { lobbyStatus.textContent = 'Membuat kelas…'; network.createRoom(); });
joinClassForm.addEventListener('submit', event => { event.preventDefault(); const code = classCodeInput.value.trim().toUpperCase(); if (code.length !== 6) { lobbyStatus.textContent = 'Masukkan kode kelas 6 karakter.'; return; } lobbyStatus.textContent = 'Menghubungkan ke kelas…'; network.joinRoom(code); });
network.resumeSaved();
renderer.domElement.addEventListener('click', () => {
  if (!touchControls && gameStarted && !cctvMode && document.pointerLockElement !== renderer.domElement && modal.hidden && readerModal.hidden) {
    renderer.domElement.requestPointerLock?.();
  }
});
let lastStudentButtonLabel = '';
let lastStudentButtonDisabled = null;
function syncStudentButton() {
  const { emptySeats, entering } = classroomStudents.getStatus();
  const label = entering ? 'Murid sedang masuk…' : emptySeats ? `＋ Masukkan murid · ${emptySeats}` : 'Kelas penuh';
  const disabled = entering || emptySeats === 0;
  if (label !== lastStudentButtonLabel) {
    addStudentButton.textContent = label;
    lastStudentButtonLabel = label;
  }
  if (disabled !== lastStudentButtonDisabled) {
    addStudentButton.disabled = disabled;
    lastStudentButtonDisabled = disabled;
  }
}
addStudentButton.addEventListener('click', (event) => {
  event.preventDefault();
  event.stopPropagation();
  classroomStudents.addStudent();
  syncStudentButton();
  if (!touchControls) renderer.domElement.requestPointerLock?.();
});
document.addEventListener('pointerlockchange', () => {
  syncPlayingState();
});
let isSeated = false;
let seatedChair = null;
document.addEventListener('keydown', (event) => {
  if (event.code === 'KeyE' && event.repeat) return;
  if (event.code === 'KeyV' && event.repeat) return;
  const overlayOpen = !modal.hidden || !readerModal.hidden;
  if (!overlayOpen && event.code === 'KeyV' && networkRole !== 'cctv') {
    event.preventDefault();
    setCctvMode(!cctvMode);
  }
  if (!overlayOpen && !cctvMode && ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)) { keys.add(event.code); event.preventDefault(); }
  if (event.code === 'Escape' && !modal.hidden) closeBoard();
  if (event.code === 'Escape' && !readerModal.hidden) learning.close();
  if (!overlayOpen && !cctvMode && event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) triggerJump();
  }
  if (!overlayOpen && !cctvMode && event.code === 'KeyE') activateContextAction();
});
document.addEventListener('keyup', (event) => keys.delete(event.code));
document.addEventListener('mousemove', (event) => {
  if (touchControls || document.pointerLockElement !== renderer.domElement || !modal.hidden || !readerModal.hidden) return;
  yaw -= event.movementX * 0.0022;
  pitch = THREE.MathUtils.clamp(pitch - event.movementY * 0.0018, -1.15, 1.15);
});
let yaw = 0, pitch = 0, nearBoard = false, nearBook = null, nearChair = null;
const clock = new THREE.Clock();
function applyTeacherSnapshot(state) {
  if (!state?.teacher) return;
  const teacher = state.teacher;
  const pose = { id: 'teacher', x: teacher.x, y: teacher.y || 0, z: teacher.z, yaw: teacher.yaw, pitch: teacher.pitch, anim: teacher.anim || (teacher.moving ? 'walk' : 'idle') };
  if (remotePlayers.peers.has('teacher')) remotePlayers.updatePeerPose(pose);
  else remotePlayers.upsertPeer({ ...pose, name: 'Guru', appearance: sanitizeAppearance({ name: 'Guru', skin: '#d99866', hairStyle: 'short', hairColor: '#242024', topColor: '#4d8266', bottomColor: '#394c57' }) });
  remoteClassroomState = state.classroom || null;
  if (remoteClassroomState) classroomStudents.applyNetworkState(remoteClassroomState);
}
function triggerJump() {
  const playing = touchControls ? gameStarted : document.pointerLockElement === renderer.domElement;
  if (!playing || cctvMode || isSeated || !modal.hidden || !readerModal.hidden || jumpStartedAt !== null) return;
  const time = clock.elapsedTime;
  if (time < nextJumpAt) return;
  jumpStartedAt = time;
  nextJumpAt = time + 0.82;
}
function stopJump() {
  jumpStartedAt = null;
  jumpOffset = 0;
}
function updateJump(time) {
  if (jumpStartedAt !== null) {
    const progress = (time - jumpStartedAt) / 0.62;
    if (progress >= 1) {
      jumpStartedAt = null;
      jumpOffset = 0;
    } else {
      const t = Math.max(0, progress);
      jumpOffset = 4 * 0.42 * t * (1 - t);
    }
  }
  camera.position.y = (isSeated ? 1.48 : 1.65) + jumpOffset;
}
jumpButton.addEventListener('click', (event) => {
  event.preventDefault();
  event.stopPropagation();
  triggerJump();
});
const direction = new THREE.Vector3();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const centerRay = new THREE.Raycaster();
let lastFrame = 0;

function activateContextAction() {
  if (!modal.hidden || !readerModal.hidden) return;
  if (nearBoard) {
    keys.clear(); modal.hidden = false; document.exitPointerLock?.(); refreshBoardTexture(); syncPlayingState();
  } else if (nearBook) {
    learning.openCatalog();
  } else if (nearChair || isSeated) {
    if (isSeated) {
      stopJump();
      classroomStudents.setSeatOccupied(seatedChair, false);
      camera.position.set(seatedChair.x, 1.65, seatedChair.z + Math.cos(yaw) * 0.72);
      isSeated = false; seatedChair = null;
    } else {
      stopJump();
      seatedChair = nearChair;
      classroomStudents.setSeatOccupied(seatedChair, true);
      camera.position.set(seatedChair.x, 1.48, seatedChair.z);
      yaw = seatedChair.yaw; pitch = 0; isSeated = true;
    }
  }
}

hint.addEventListener('click', (event) => { event.preventDefault(); event.stopPropagation(); activateContextAction(); });

function updateJoystick(clientX, clientY) {
  const rect = moveStick.getBoundingClientRect();
  const maxTravel = rect.width * 0.31;
  const dx = clientX - (rect.left + rect.width / 2);
  const dy = clientY - (rect.top + rect.height / 2);
  const distance = Math.hypot(dx, dy);
  const clamped = Math.min(distance, maxTravel);
  const ux = distance ? dx / distance : 0;
  const uy = distance ? dy / distance : 0;
  const magnitude = clamped / maxTravel;
  const effective = magnitude < 0.08 ? 0 : (magnitude - 0.08) / 0.92;
  joystickX = ux * effective;
  joystickY = -uy * effective;
  stickKnob.style.transform = `translate(${(ux * clamped).toFixed(1)}px, ${(uy * clamped).toFixed(1)}px)`;
}
function resetJoystick() {
  joystickPointerId = null;
  joystickX = 0; joystickY = 0;
  stickKnob.style.transform = 'translate(0, 0)';
  moveStick.classList.remove('is-active');
}
moveStick.addEventListener('pointerdown', (event) => {
  event.preventDefault(); event.stopPropagation();
  if (joystickPointerId !== null) return;
  joystickPointerId = event.pointerId;
  moveStick.classList.add('is-active');
  moveStick.setPointerCapture(event.pointerId);
  updateJoystick(event.clientX, event.clientY);
});
moveStick.addEventListener('pointermove', (event) => {
  if (event.pointerId !== joystickPointerId) return;
  event.preventDefault(); updateJoystick(event.clientX, event.clientY);
});
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) moveStick.addEventListener(eventName, (event) => {
  if (event.pointerId === joystickPointerId) resetJoystick();
});
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || !touchControls || !gameStarted || cctvMode || !modal.hidden || !readerModal.hidden) return;
  lookPointerId = event.pointerId; lastLookX = event.clientX; lastLookY = event.clientY;
  renderer.domElement.setPointerCapture(event.pointerId);
  event.preventDefault();
});
renderer.domElement.addEventListener('pointermove', (event) => {
  if (event.pointerId !== lookPointerId) return;
  const dx = event.clientX - lastLookX; const dy = event.clientY - lastLookY;
  lastLookX = event.clientX; lastLookY = event.clientY;
  yaw -= dx * 0.004; pitch = THREE.MathUtils.clamp(pitch - dy * 0.003, -1.15, 1.15);
  event.preventDefault();
});
function endLook(event) { if (event.pointerId === lookPointerId) lookPointerId = null; }
renderer.domElement.addEventListener('pointerup', endLook);
renderer.domElement.addEventListener('pointercancel', endLook);

function animate(now) {
  requestAnimationFrame(animate);
  if (now - lastFrame < 33) return; // Cap rendering to about 30 fps for older PCs.
  lastFrame = now;
  const dt = Math.min(clock.getDelta(), 0.05);
  classroomStudents.update(dt, clock.elapsedTime);
  remotePlayers.step(dt, clock.elapsedTime);
  syncStudentButton();
  outdoorView.update(dt, clock.elapsedTime);
  if (cctvMode) {
    camera.position.copy(cctvPosition);
    const yaw = cctvBaseYaw + cctvYawOffset;
    const pitch = THREE.MathUtils.clamp(cctvBasePitch + cctvPitchOffset, -1.08, 0.08);
    const horizontal = Math.cos(pitch);
    cctvLookTarget.set(
      cctvPosition.x + Math.sin(yaw) * horizontal * 10,
      cctvPosition.y + Math.sin(pitch) * 10,
      cctvPosition.z - Math.cos(yaw) * horizontal * 10,
    );
    camera.lookAt(cctvLookTarget);
  } else {
    updateJump(clock.elapsedTime);
    camera.rotation.order = 'YXZ'; camera.rotation.y = yaw; camera.rotation.x = pitch;
  }
  forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)); right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  direction.set(0, 0, 0);
  const moveForward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + joystickY;
  const moveRight = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + joystickX;
  direction.addScaledVector(forward, moveForward).addScaledVector(right, moveRight);
  if (!cctvMode && direction.lengthSq() && !isSeated) {
    direction.normalize().multiplyScalar(3.3 * dt);
    const nextX = THREE.MathUtils.clamp(camera.position.x + direction.x, -5.55, 5.55);
    const nextZ = THREE.MathUtils.clamp(camera.position.z + direction.z, -6.55, 6.55);
    if (canWalkTo(nextX, camera.position.z)) camera.position.x = nextX;
    if (canWalkTo(camera.position.x, nextZ)) camera.position.z = nextZ;
  }
  if (networkRole === 'teacher' && now - lastNetworkPublish > 100) {
    lastNetworkPublish = now;
    network.publishState({
      teacher: { x: camera.position.x, y: jumpOffset, z: camera.position.z, yaw, pitch, moving: direction.lengthSq() > 0.001, anim: isSeated ? 'sit' : jumpOffset > 0.04 ? 'jump' : direction.lengthSq() > 0.001 ? 'walk' : 'idle' },
      classroom: classroomStudents.getNetworkState(),
    });
  }
  centerRay.setFromCamera(new THREE.Vector2(0, 0), camera);
  nearBoard = camera.position.distanceTo(board.position) < 5 && centerRay.intersectObject(board).length > 0;
  const bookHit = centerRay.intersectObjects(books, false)[0]?.object;
  nearBook = bookHit && camera.position.distanceTo(bookHit.position) < 2.8 ? bookHit : null;
  nearChair = null;
  if (!isSeated && !nearBoard && !nearBook) {
    let closestDistance = 1.45;
    for (const chair of studentChairs) {
      if (classroomStudents.isSeatOccupied(chair)) continue;
      const distance = Math.hypot(camera.position.x - chair.x, camera.position.z - chair.z);
      if (distance < closestDistance) { closestDistance = distance; nearChair = chair; }
    }
  }
  hintLabel.textContent = nearBoard ? 'Buka papan tulis' : nearBook ? 'Baca buku' : isSeated ? 'Berdiri' : 'Duduk';
  hint.hidden = cctvMode || (!nearBoard && !nearBook && !nearChair && !isSeated) || (!touchControls && document.pointerLockElement !== renderer.domElement) || (touchControls && !gameStarted) || !modal.hidden || !readerModal.hidden;
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); renderer.setSize(innerWidth, innerHeight); });
