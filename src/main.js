import * as THREE from 'three';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createLearningExperience } from './learning/learning.js';
import { createClassroomStudents } from './classroom/classroom_students.js';
import { createOutdoorView } from './classroom/outdoor_view.js';
import { createClassroomCurtains } from './classroom/classroom_curtains.js';
import { canWalkTo, CLASSROOM_AVATAR_SCALE, CLASSROOM_REAR_Z, findSeatExitPosition, SEATED_AVATAR_ROOT_Y, STUDENT_ROW_OFFSET, TEACHER_SEATED_AVATAR_ROOT_Y, TEACHING_PLATFORM_END_Z, TEACHING_PLATFORM_HEIGHT, TEACHING_RAMP_END_Z, studentSeats } from './classroom/furniture_collision.js';
import { ClassroomNetwork } from './network/classroom_network.js';
import { ClassroomAudio } from './network/classroom_audio.js';
import { buildCharacterAvatarRig, createCharacterNameplate, createChatBubble, createVoiceIndicator, RemotePlayerManager, randomizeAppearance, sanitizeAppearance } from './characters/vendor/character_system.js';
import { mountStudio } from './studio/studio.js';
import { CHAT_BUBBLE_DURATION, MAX_CHAT_LENGTH } from './network/chat_constants.js';

let pdfjsLibPromise;
function getPdfJs() {
  if (!pdfjsLibPromise) pdfjsLibPromise = import('pdfjs-dist').then(pdfjsLib => {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    return pdfjsLib;
  });
  return pdfjsLibPromise;
}

const touchControls = window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 || innerWidth <= 760;
const installButton = document.querySelector('#install-app');
let deferredInstallPrompt = window.ruangKelasInstallPrompt || null;
const appIsInstalled = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
if (appIsInstalled) installButton.hidden = true;
else if (deferredInstallPrompt) installButton.hidden = false;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  window.ruangKelasInstallPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  window.ruangKelasInstallPrompt = null;
  installButton.hidden = true;
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  window.ruangKelasInstallPrompt = null;
  installButton.hidden = true;
});
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(error => {
    console.warn('Service worker tidak dapat didaftarkan:', error);
  });
}
const studioMode = new URLSearchParams(location.search).has('studio');
const host = document.querySelector('#scene');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#c9ded5');
scene.fog = new THREE.Fog('#c9ded5', 15, 34);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 60);
camera.position.set(0, 1.65, CLASSROOM_REAR_Z - 0.55);
const cctvPosition = new THREE.Vector3(5.15, 3.86, CLASSROOM_REAR_Z - 1.05);
const cctvTarget = new THREE.Vector3(0, 1.15, 1.3);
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
  monitorBezel: new THREE.MeshLambertMaterial({ color: '#34423d' }),
  monitorDisplay: new THREE.MeshBasicMaterial({ color: '#9bbdb0' }),
  keyboard: new THREE.MeshLambertMaterial({ color: '#394944' }),
  keycap: new THREE.MeshLambertMaterial({ color: '#c8cbbd' }),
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
const classroomCenterZ = (CLASSROOM_REAR_Z - 7) / 2;
const classroomDepth = CLASSROOM_REAR_Z + 7;
addBox('floor', 0, -0.12, classroomCenterZ, 12, 0.24, classroomDepth, mats.floor);
// The raised dais transitions into the classroom floor through a walkable ramp.
const platformLength = TEACHING_PLATFORM_END_Z + 7;
addBox('raised teaching floor', 0, TEACHING_PLATFORM_HEIGHT / 2, (-7 + TEACHING_PLATFORM_END_Z) / 2, 11.5, TEACHING_PLATFORM_HEIGHT, platformLength, mats.floor);
const rampGeometry = new THREE.BufferGeometry();
const rampVertices = [
  -5.75, TEACHING_PLATFORM_HEIGHT, TEACHING_PLATFORM_END_Z,
  5.75, TEACHING_PLATFORM_HEIGHT, TEACHING_PLATFORM_END_Z,
  5.75, 0, TEACHING_RAMP_END_Z,
  -5.75, 0, TEACHING_RAMP_END_Z,
  -5.75, 0, TEACHING_PLATFORM_END_Z,
  5.75, 0, TEACHING_PLATFORM_END_Z,
];
rampGeometry.setAttribute('position', new THREE.Float32BufferAttribute(rampVertices, 3));
rampGeometry.setIndex([0, 2, 1, 0, 3, 2, 0, 3, 4, 1, 5, 2, 0, 4, 5, 0, 5, 1]);
rampGeometry.computeVertexNormals();
scene.add(new THREE.Mesh(rampGeometry, new THREE.MeshLambertMaterial({ color: '#b9815d', side: THREE.DoubleSide })));
addBox('back wall', 0, 2.2, -7, 12, 4.4, 0.22, mats.wall);
addBox('left wall below windows', -6, 0.9, classroomCenterZ, 0.22, 1.8, classroomDepth, mats.wall);
addBox('left wall above windows', -6, 3.94, classroomCenterZ, 0.22, 0.92, classroomDepth, mats.wall);
for (const [z, length] of [[-6.34, 1.32], [-2.75, 1.15], [0.75, 1.15], [4.25, 1.15], [8.84, 3.32]]) {
  addBox('left wall between windows', -6, 2.65, z, 0.22, 1.65, length, mats.wall);
}
addBox('right wall', 6, 2.2, classroomCenterZ, 0.22, 4.4, classroomDepth, mats.wall);
addBox('front wall left', -4.3, 2.2, CLASSROOM_REAR_Z, 3.4, 4.4, 0.22, mats.wall);
addBox('front wall right', 4.3, 2.2, CLASSROOM_REAR_Z, 3.4, 4.4, 0.22, mats.wall);
addBox('ceiling', 0, 4.42, classroomCenterZ, 12, 0.16, classroomDepth, mats.trim);
for (const x of [-2.8, 2.8]) {
  for (const z of [-4.2, 0, 4.2, 8.4]) {
    addBox('ceiling lamp housing', x, 4.29, z, 1.75, 0.12, 0.5, mats.lampHousing);
    addBox('ceiling lamp diffuser', x, 4.22, z, 1.53, 0.025, 0.32, mats.lampPanel);
  }
}

// Windows along the left side.
const windowCenters = [-4.5, -1, 2.5, 6];
const windows = [];
for (const z of windowCenters) {
  windows.push(addBox('window', -5.86, 2.65, z, 0.04, 1.65, 2.35, mats.glass));
  addBox('window sill', -5.72, 1.78, z, 0.36, 0.1, 2.5, mats.trim);
  addBox('window divider', -5.81, 2.65, z, 0.12, 1.75, 0.07, mats.trim);
}
const classroomCurtains = createClassroomCurtains(scene, windowCenters);
const outdoorView = createOutdoorView(scene);

// The split front wall leaves a proper single-door opening instead of a wide gap.
addBox('entry wall left', -1.75, 2.2, CLASSROOM_REAR_Z, 1.7, 4.4, 0.22, mats.wall);
addBox('entry wall right', 1.75, 2.2, CLASSROOM_REAR_Z, 1.7, 4.4, 0.22, mats.wall);
addBox('entry wall header', 0, 3.38, CLASSROOM_REAR_Z, 1.8, 2.04, 0.22, mats.wall);
addBox('door frame left', -0.88, 1.22, CLASSROOM_REAR_Z - 0.12, 0.12, 2.44, 0.24, mats.doorFrame);
addBox('door frame right', 0.88, 1.22, CLASSROOM_REAR_Z - 0.12, 0.12, 2.44, 0.24, mats.doorFrame);
addBox('door frame top', 0, 2.44, CLASSROOM_REAR_Z - 0.12, 1.88, 0.14, 0.24, mats.doorFrame);
const entryDoor = new THREE.Group();
entryDoor.position.set(-0.82, 0, CLASSROOM_REAR_Z - 0.06);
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
addBox('board frame', 0, 2.62, -6.78, 5.9, 2.05, 0.16, mats.wood);
const board = addBox('whiteboard', 0, 2.62, -6.66, 5.55, 1.72, 0.05, mats.board, true);
// Projection screens flank the central writing board.
const screenFrameMaterial = new THREE.MeshLambertMaterial({ color: '#9d8060' });
const screenMaterial = new THREE.MeshBasicMaterial({ color: '#eee9d8' });
const screenCenters = [-4.25, 4.25];
const projectorScreens = [];
const projectorCanvas = document.createElement('canvas');
projectorCanvas.width = 1660;
projectorCanvas.height = 1300;
const projectorContext = projectorCanvas.getContext('2d', { alpha: false });
projectorContext.fillStyle = '#eee9d8';
projectorContext.fillRect(0, 0, projectorCanvas.width, projectorCanvas.height);
const projectorTexture = new THREE.CanvasTexture(projectorCanvas);
projectorTexture.colorSpace = THREE.SRGBColorSpace;
projectorTexture.minFilter = THREE.LinearFilter;
for (const x of screenCenters) {
  addBox('projector screen frame', x, 2.62, -6.72, 1.82, 1.46, 0.12, screenFrameMaterial);
  projectorScreens.push(addBox('projector screen', x, 2.62, -6.645, 1.66, 1.3, 0.025, screenMaterial));
}
function addProjectionBeam(sourceX, targetX) {
  const source = new THREE.Vector3(sourceX, 4.02, -2.72);
  const target = new THREE.Vector3(targetX, 2.62, -6.55);
  const halfWidth = 0.82;
  const halfHeight = 0.57;
  const vertices = [
    source.x - 0.07, source.y - 0.04, source.z, source.x + 0.07, source.y - 0.04, source.z,
    source.x + 0.07, source.y + 0.04, source.z, source.x - 0.07, source.y + 0.04, source.z,
    target.x - halfWidth, target.y - halfHeight, target.z, target.x + halfWidth, target.y - halfHeight, target.z,
    target.x + halfWidth, target.y + halfHeight, target.z, target.x - halfWidth, target.y + halfHeight, target.z,
  ];
  const indices = [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const beam = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#f4ecc5', transparent: true, opacity: 0.085, side: THREE.DoubleSide, depthWrite: false }));
  beam.raycast = () => {};
  scene.add(beam);
}
for (let i = 0; i < screenCenters.length; i += 1) {
  const x = screenCenters[i];
  const projectorX = x < 0 ? -2.05 : 2.05;
  addBox('projector ceiling mount', projectorX, 4.12, -2.72, 0.09, 0.22, 0.09, mats.metal);
  addBox('ceiling projector', projectorX, 3.96, -2.72, 0.42, 0.2, 0.34, mats.lampHousing);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: '#e5edcf' }));
  lens.position.set(projectorX, 3.96, -2.91);
  scene.add(lens);
  addProjectionBeam(projectorX, x);
}
// The teacher's station sits to the right of the board when viewed from the class.
const teacherSeat = { x: 4.9, z: -5.75, yaw: Math.PI };
const studentChairs = [teacherSeat];
addBox('teacher desk top', 4.9, 0.92 + TEACHING_PLATFORM_HEIGHT, -4.7, 1.5, 0.15, 0.85, mats.woodLight);
for (const x of [4.3, 5.5]) for (const z of [-5, -4.4]) addBox('teacher desk leg', x, 0.43 + TEACHING_PLATFORM_HEIGHT, z, 0.09, 0.85, 0.09, mats.metal);
const monitorCanvas = document.createElement('canvas');
monitorCanvas.width = 960;
monitorCanvas.height = 540;
const monitorContext = monitorCanvas.getContext('2d', { alpha: false });
const monitorTexture = new THREE.CanvasTexture(monitorCanvas);
monitorTexture.colorSpace = THREE.SRGBColorSpace;
monitorTexture.minFilter = THREE.LinearFilter;
const monitorScreenMaterial = new THREE.MeshBasicMaterial({ map: monitorTexture });
function paintMonitorWallpaper() {
  const w = monitorCanvas.width;
  const h = monitorCanvas.height;
  const sky = monitorContext.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, '#9eb9a7');
  sky.addColorStop(0.55, '#76988d');
  sky.addColorStop(1, '#435f5b');
  monitorContext.fillStyle = sky;
  monitorContext.fillRect(0, 0, w, h);
  monitorContext.fillStyle = '#ead9a8';
  monitorContext.beginPath();
  monitorContext.arc(720, 170, 76, 0, Math.PI * 2);
  monitorContext.fill();
  monitorContext.fillStyle = '#739184';
  monitorContext.beginPath();
  monitorContext.moveTo(0, 350); monitorContext.lineTo(155, 205); monitorContext.lineTo(300, 350);
  monitorContext.lineTo(470, 175); monitorContext.lineTo(700, 365); monitorContext.lineTo(845, 230);
  monitorContext.lineTo(w, 355); monitorContext.lineTo(w, h); monitorContext.lineTo(0, h); monitorContext.closePath();
  monitorContext.fill();
  monitorContext.fillStyle = '#496e68';
  monitorContext.beginPath();
  monitorContext.moveTo(0, 405); monitorContext.lineTo(210, 285); monitorContext.lineTo(370, 420);
  monitorContext.lineTo(560, 300); monitorContext.lineTo(800, 430); monitorContext.lineTo(w, 320);
  monitorContext.lineTo(w, h); monitorContext.lineTo(0, h); monitorContext.closePath();
  monitorContext.fill();
  monitorContext.fillStyle = 'rgba(27, 43, 39, 0.78)';
  monitorContext.beginPath();
  monitorContext.roundRect(332, 482, 296, 42, 15);
  monitorContext.fill();
  ['#e6bf76', '#9fc7ad', '#d88c72', '#d9e1d4', '#8aa9c1'].forEach((color, index) => {
    monitorContext.fillStyle = color;
    monitorContext.beginPath();
    monitorContext.roundRect(354 + index * 50, 491, 24, 24, 6);
    monitorContext.fill();
  });
  monitorTexture.needsUpdate = true;
}
paintMonitorWallpaper();
// A compact desktop computer faces the teacher's chair.
const teacherMonitor = new THREE.Group();
// Put the computer at the far, right corner of the desk, beside the classroom wall.
teacherMonitor.position.set(5.25, 0, -4.43);
teacherMonitor.rotation.y = 0.28;
scene.add(teacherMonitor);
function addMonitorPart(name, x, y, z, sx, sy, sz, material) {
  const part = new THREE.Mesh(boxGeo, material);
  part.name = name;
  part.position.set(x, y, z);
  part.scale.set(sx, sy, sz);
  teacherMonitor.add(part);
  return part;
}
addMonitorPart('computer monitor base', 0, 1.02 + TEACHING_PLATFORM_HEIGHT, 0, 0.3, 0.035, 0.17, mats.monitorBezel);
addMonitorPart('computer monitor stand', 0, 1.14 + TEACHING_PLATFORM_HEIGHT, 0, 0.06, 0.2, 0.06, mats.metal);
addMonitorPart('computer monitor bezel', 0, 1.42 + TEACHING_PLATFORM_HEIGHT, 0, 0.72, 0.44, 0.075, mats.monitorBezel);
addMonitorPart('computer monitor display', 0, 1.42 + TEACHING_PLATFORM_HEIGHT, -0.043, 0.65, 0.37, 0.012, monitorScreenMaterial);
addMonitorPart('computer display top bar', 0, 1.56 + TEACHING_PLATFORM_HEIGHT, -0.05, 0.55, 0.018, 0.008, mats.board);
addMonitorPart('computer display content', -0.07, 1.42 + TEACHING_PLATFORM_HEIGHT, -0.05, 0.34, 0.09, 0.008, mats.bookPage);
addBox('computer keyboard', 4.86, 1.03 + TEACHING_PLATFORM_HEIGHT, -4.92, 0.48, 0.045, 0.17, mats.keyboard);
for (let row = 0; row < 3; row += 1) {
  for (let column = 0; column < 7; column += 1) {
    addBox('computer keyboard key', 4.67 + column * 0.063, 1.058 + TEACHING_PLATFORM_HEIGHT, -4.975 + row * 0.048, 0.048, 0.012, 0.032, mats.keycap);
  }
}
addBox('computer mouse', 5.22, 1.045 + TEACHING_PLATFORM_HEIGHT, -4.91, 0.1, 0.045, 0.14, mats.monitorBezel);
addBox('teacher chair seat', 4.9, 0.48 + TEACHING_PLATFORM_HEIGHT, -5.75, 0.78, 0.1, 0.68, mats.wood);
addBox('teacher chair back', 4.9, 0.88 + TEACHING_PLATFORM_HEIGHT, -6.05, 0.78, 0.72, 0.1, mats.wood);
for (const dx of [-0.31, 0.31]) for (const z of [-6, -5.5]) addBox('teacher chair leg', 4.9 + dx, 0.24 + TEACHING_PLATFORM_HEIGHT, z, 0.055, 0.48, 0.055, mats.metal);

// Five rows of four student desks, facing the board.
const books = [];
for (const baseZ of [-4.3, -2.15, 0, 2.15, 4.3]) {
  const z = baseZ + STUDENT_ROW_OFFSET;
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
  }
}

const classroomStudents = createClassroomStudents(scene, studentSeats, entryDoor);
const network = new ClassroomNetwork();
const classroomAudio = new ClassroomAudio(network);
const remotePlayers = new RemotePlayerManager({ scale: CLASSROOM_AVATAR_SCALE });
scene.add(remotePlayers.group);
const teacherAppearance = sanitizeAppearance({ name: 'Guru', skin: '#d99866', hairStyle: 'short', hairColor: '#242024', topColor: '#4d8266', bottomColor: '#394c57' });
let localCctvAvatar = null;
let localCctvAvatarKey = null;
let networkRole = null;
let lastNetworkPublish = 0;
let remoteClassroomState = null;
let networkPlayer = null;
const networkPlayerSeats = new Map();
const networkPlayers = new Map();
let networkTeacherSeat = null;
const speakingPeers = new Map();
const pendingChatMessages = new Map();
const enteringNetworkPlayers = new Set();
let playerEntry = null;
let audioStatusTimer = null;
let localChatMessage = null;
let localChatUntil = 0;

// The same free-form canvas is shown in the interaction window and on the classroom board.
const boardCanvas = document.querySelector('#board-canvas');
const boardContext = boardCanvas.getContext('2d', { willReadFrequently: false });
const surfaceFocus = document.querySelector('#surface-focus');
const surfaceFocusCanvas = document.querySelector('#surface-focus-canvas');
const surfaceFocusContext = surfaceFocusCanvas.getContext('2d', { alpha: false });
let focusedSurfaceKind = null;
let availableSurfaceKind = null;
let directlyViewedSurfaceKind = null;
let presentationState = null;
let presentationDocument = null;
let presentationLoadingTask = null;
let presentationDocumentId = null;
let presentationLoad = null;
let presentationRender = null;
let presentationRenderVersion = 0;
let presentationError = '';
function updateFocusedSurface() {
  if (!focusedSurfaceKind) return;
  const source = focusedSurfaceKind === 'board' ? boardCanvas : projectorCanvas;
  if (surfaceFocusCanvas.width !== source.width || surfaceFocusCanvas.height !== source.height) {
    surfaceFocusCanvas.width = source.width;
    surfaceFocusCanvas.height = source.height;
  }
  surfaceFocusContext.clearRect(0, 0, source.width, source.height);
  surfaceFocusContext.drawImage(source, 0, 0, source.width, source.height);
}
const boardColor = '#354d48';
const boardTexture = new THREE.CanvasTexture(boardCanvas);
boardTexture.colorSpace = THREE.SRGBColorSpace;
boardTexture.minFilter = THREE.LinearFilter;
const boardSurface = new THREE.Mesh(new THREE.PlaneGeometry(5.36, 1.56), new THREE.MeshBasicMaterial({ map: boardTexture }));
boardSurface.position.set(0, 2.62, -6.625); scene.add(boardSurface);
function refreshBoardTexture() { boardTexture.needsUpdate = true; if (focusedSurfaceKind === 'board') updateFocusedSurface(); }
function fillBoard() { boardContext.fillStyle = boardColor; boardContext.fillRect(0, 0, boardCanvas.width, boardCanvas.height); refreshBoardTexture(); }
fillBoard();
let activeColor = '#f4f1df';
let erasing = false;
let drawing = false;
let previousPoint = null;
let currentStrokeId = null;
let boardTextMode = false;
const activeBoardStrokes = new Map();
function applyBoardOperation(operation, refresh = true) {
  if (!operation) return;
  if (operation.type === 'clear') {
    fillBoard(); activeBoardStrokes.clear(); drawing = false; previousPoint = null; currentStrokeId = null;
    return;
  }
  if (operation.type === 'start') {
    const { id, point, color, width } = operation;
    if (typeof id !== 'string' || !point) return;
    boardContext.beginPath(); boardContext.arc(point.x, point.y, width / 2, 0, Math.PI * 2);
    boardContext.fillStyle = color; boardContext.fill();
    activeBoardStrokes.set(id, { point, color, width });
  } else if (operation.type === 'point') {
    const stroke = activeBoardStrokes.get(operation.id);
    if (!stroke || !operation.point) return;
    boardContext.beginPath(); boardContext.moveTo(stroke.point.x, stroke.point.y); boardContext.lineTo(operation.point.x, operation.point.y);
    boardContext.lineWidth = stroke.width; boardContext.lineCap = 'round'; boardContext.lineJoin = 'round';
    boardContext.strokeStyle = stroke.color; boardContext.stroke(); stroke.point = operation.point;
  } else if (operation.type === 'text') {
    boardContext.fillStyle = operation.color; boardContext.font = '500 36px "DM Sans", sans-serif';
    boardContext.textBaseline = 'middle'; boardContext.fillText(operation.text, operation.point.x, operation.point.y, 1400);
  } else if (operation.type === 'end') activeBoardStrokes.delete(operation.id);
  if (refresh) refreshBoardTexture();
}
function restoreBoardStrokes(strokes = []) {
  fillBoard(); activeBoardStrokes.clear(); drawing = false; previousPoint = null; currentStrokeId = null;
  for (const stroke of strokes) {
    if (stroke.type === 'text') { applyBoardOperation(stroke, false); continue; }
    if (!stroke.points?.length) continue;
    applyBoardOperation({ type: 'start', id: stroke.id, point: stroke.points[0], color: stroke.color, width: stroke.width }, false);
    for (const point of stroke.points.slice(1)) applyBoardOperation({ type: 'point', id: stroke.id, point }, false);
    if (!stroke.active) applyBoardOperation({ type: 'end', id: stroke.id }, false);
  }
  refreshBoardTexture();
}
function canvasPoint(event) {
  const rect = boardCanvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * boardCanvas.width / rect.width, y: (event.clientY - rect.top) * boardCanvas.height / rect.height };
}
boardCanvas.addEventListener('pointerdown', (event) => {
  if (!network.connected || !['teacher', 'player'].includes(networkRole)) return;
  if (boardTextMode) {
    const text = document.querySelector('#board-text').value.trim();
    if (!text) { document.querySelector('#board-text').focus(); return; }
    network.publishBoardOperation({ type: 'text', text, point: canvasPoint(event), color: activeColor });
    boardTextMode = false; boardCanvas.classList.remove('is-text-mode');
    document.querySelector('#board-text-mode').setAttribute('aria-pressed', 'false');
    return;
  }
  drawing = true; boardCanvas.setPointerCapture(event.pointerId);
  previousPoint = canvasPoint(event);
  currentStrokeId = `${network.sessionToken}:${crypto.randomUUID()}`;
  const operation = { type: 'start', id: currentStrokeId, point: previousPoint, color: erasing ? boardColor : activeColor, width: erasing ? 30 : 8 };
  network.publishBoardOperation(operation);
});
boardCanvas.addEventListener('pointermove', (event) => {
  if (!drawing || !currentStrokeId) return;
  const point = canvasPoint(event);
  if (Math.hypot(point.x - previousPoint.x, point.y - previousPoint.y) < 2.5) return;
  const operation = { type: 'point', id: currentStrokeId, point };
  network.publishBoardOperation(operation); previousPoint = point;
});
function finishDrawing() {
  if (!drawing) return;
  drawing = false;
  if (currentStrokeId) network.publishBoardOperation({ type: 'end', id: currentStrokeId });
  currentStrokeId = null; previousPoint = null;
}
boardCanvas.addEventListener('pointerup', finishDrawing);
boardCanvas.addEventListener('pointercancel', finishDrawing);
document.querySelector('#board-text-mode').addEventListener('click', (event) => {
  boardTextMode = !boardTextMode;
  drawing = false; currentStrokeId = null; previousPoint = null;
  erasing = false; document.querySelector('#eraser').setAttribute('aria-pressed', 'false');
  event.currentTarget.setAttribute('aria-pressed', String(boardTextMode));
  boardCanvas.classList.toggle('is-text-mode', boardTextMode);
  if (boardTextMode) document.querySelector('#board-text').focus();
});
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
document.querySelector('#clear-board').addEventListener('click', () => {
  if (!network.connected || !['teacher', 'player'].includes(networkRole)) return;
  network.publishBoardOperation({ type: 'clear' });
});

const keys = new Set();
const start = document.querySelector('#start');
const hud = document.querySelector('.hud');
const controlsLabel = document.querySelector('#controls-label');
const hint = document.querySelector('#hint');
const hintLabel = document.querySelector('#hint-label');
const hintKey = document.querySelector('#hint-key');
const moveStick = document.querySelector('#move-stick');
const stickKnob = document.querySelector('#stick-knob');
const jumpButton = document.querySelector('#jump-button');
const viewToggle = document.querySelector('#view-toggle');
const micToggle = document.querySelector('#mic-toggle');
const micToggleLabel = document.querySelector('#mic-toggle-label');
const chatToggle = document.querySelector('#chat-toggle');
const chatComposer = document.querySelector('#chat-composer');
const chatInput = document.querySelector('#chat-input');
const chatCancel = document.querySelector('#chat-cancel');
const chatCount = document.querySelector('#chat-count');
const chatFeedback = document.querySelector('#chat-feedback');
const audioStatus = document.querySelector('#audio-status');
const cctvHelp = document.querySelector('#cctv-help');
const lobbyStatus = document.querySelector('#lobby-status');
const roomBadge = document.querySelector('#room-badge');
const createClassButton = document.querySelector('#create-class');
const joinClassForm = document.querySelector('#join-class');
const classCodeInput = document.querySelector('#class-code');
const playerNameInput = document.querySelector('#player-name');
const modal = document.querySelector('#board-modal');
const readerModal = document.querySelector('#reader-modal');
const controlsModal = document.querySelector('#controls-modal');
const helpToggle = document.querySelector('#help-toggle');
const closeControlsButton = document.querySelector('#close-controls');
const endSessionModal = document.querySelector('#end-session-modal');
const endSessionButton = document.querySelector('#end-session');
const confirmEndButton = document.querySelector('#confirm-end-session');
const cancelEndSessionButton = document.querySelector('#cancel-end-session');
const dismissEndSessionButton = document.querySelector('#dismiss-end-session');
function overlaysOpen() { return [modal, readerModal, controlsModal, endSessionModal].some(element => !element.hidden); }
const presentationControls = document.querySelector('#presentation-controls');
const presentationPanelToggle = document.querySelector('#presentation-panel-toggle');
const presentationFile = document.querySelector('#presentation-file');
const presentationPrevious = document.querySelector('#presentation-previous');
const presentationNext = document.querySelector('#presentation-next');
const presentationPage = document.querySelector('#presentation-page');
const presentationToggle = document.querySelector('#presentation-toggle');
const presentationStatus = document.querySelector('#presentation-status');
function setPresentationPanelExpanded(expanded) {
  presentationControls.dataset.collapsed = String(!expanded);
  presentationPanelToggle.setAttribute('aria-expanded', String(expanded));
  const label = expanded ? 'Tutup kontrol presentasi' : 'Buka kontrol presentasi';
  presentationPanelToggle.setAttribute('aria-label', label);
  presentationPanelToggle.title = label;
  presentationPanelToggle.innerHTML = expanded
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="1.5"/><path d="M8 21h8m-4-4v4m-2-13 5 2.5-5 2.5z"/></svg>';
}
setPresentationPanelExpanded(!touchControls);
presentationPanelToggle.addEventListener('click', () => setPresentationPanelExpanded(presentationControls.dataset.collapsed === 'true'));
function toggleSurfaceFocus() {
  if (focusedSurfaceKind) {
    focusedSurfaceKind = null;
    surfaceFocus.hidden = true;
  } else if (availableSurfaceKind) {
    focusedSurfaceKind = availableSurfaceKind;
    updateFocusedSurface();
    surfaceFocus.hidden = false;
  }
}
function paintPresentationCanvas(background = '#eee9d8') {
  projectorContext.fillStyle = background;
  projectorContext.fillRect(0, 0, projectorCanvas.width, projectorCanvas.height);
  projectorTexture.needsUpdate = true;
  paintMonitorWallpaper();
  if (focusedSurfaceKind === 'screen') updateFocusedSurface();
}
function drawContainedImage(context, canvas, image, background = '#f4f1e8') {
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const scale = Math.min(canvas.width / image.width, canvas.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
}
function updatePresentationControls() {
  const teacherAtDesk = networkRole === 'teacher' && isSeated && seatedChair === teacherSeat;
  const hasDeck = !!presentationState;
  const teacherOnPlatform = networkRole === 'teacher' && !isSeated && camera.position.z <= TEACHING_PLATFORM_END_Z;
  const canControlPresentation = teacherAtDesk || (hasDeck && teacherOnPlatform);
  presentationControls.hidden = !gameStarted || cctvMode || !canControlPresentation || overlaysOpen();
  presentationPrevious.disabled = !hasDeck || !presentationState.active || presentationState.page <= 1;
  presentationNext.disabled = !hasDeck || !presentationState.active || presentationState.page >= presentationState.pageCount;
  presentationToggle.disabled = !hasDeck;
  const actionLabel = presentationState?.active ? 'Akhiri presentasi' : 'Tayangkan PDF';
  presentationToggle.setAttribute('aria-label', actionLabel);
  presentationToggle.title = actionLabel;
  presentationToggle.innerHTML = presentationState?.active
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7z"/></svg>';
  presentationPage.textContent = hasDeck ? `${presentationState.page} / ${presentationState.pageCount}` : '— / —';
  presentationStatus.textContent = presentationError;
}
async function loadPresentationDocument(id) {
  if (presentationDocumentId === id && presentationDocument) return presentationDocument;
  if (presentationLoad?.id === id) return presentationLoad.promise;
  presentationLoadingTask?.destroy();
  presentationDocument = null;
  presentationLoadingTask = null;
  presentationDocumentId = null;
  const url = `/api/rooms/${network.code}/presentation.pdf?v=${encodeURIComponent(id)}`;
  const promise = getPdfJs().then(pdfjsLib => {
    const loadingTask = pdfjsLib.getDocument({ url });
    presentationLoadingTask = loadingTask;
    return loadingTask.promise.then(documentProxy => {
      if (presentationState?.id !== id) {
        loadingTask.destroy();
        if (presentationLoadingTask === loadingTask) presentationLoadingTask = null;
        return null;
      }
      presentationDocument = documentProxy;
      presentationDocumentId = id;
      return documentProxy;
    });
  });
  presentationLoad = { id, promise };
  try { return await promise; } finally { if (presentationLoad?.promise === promise) presentationLoad = null; }
}
async function renderPresentationPage() {
  const version = ++presentationRenderVersion;
  presentationRender?.cancel?.();
  const state = presentationState;
  const visible = !!state?.active;
  screenMaterial.map = visible ? projectorTexture : null;
  screenMaterial.color.set(visible ? '#ffffff' : '#eee9d8');
  screenMaterial.needsUpdate = true;
  if (!visible) { paintPresentationCanvas(); updatePresentationControls(); return; }
  try {
    const documentProxy = await loadPresentationDocument(state.id);
    if (!documentProxy || version !== presentationRenderVersion) return;
    const page = await documentProxy.getPage(state.page);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min((projectorCanvas.width - 56) / baseViewport.width, (projectorCanvas.height - 56) / baseViewport.height);
    const viewport = page.getViewport({ scale });
    const staging = document.createElement('canvas');
    staging.width = Math.ceil(viewport.width);
    staging.height = Math.ceil(viewport.height);
    const task = page.render({ canvasContext: staging.getContext('2d'), viewport });
    presentationRender = task;
    await task.promise;
    if (version !== presentationRenderVersion) return;
    drawContainedImage(projectorContext, projectorCanvas, staging);
    projectorTexture.needsUpdate = true;
    drawContainedImage(monitorContext, monitorCanvas, staging, '#283b37');
    monitorTexture.needsUpdate = true;
    if (focusedSurfaceKind === 'screen') updateFocusedSurface();
    presentationError = '';
  } catch (error) {
    if (error?.name !== 'RenderingCancelledException') {
      presentationError = 'PDF tidak dapat ditampilkan.';
      console.error('Gagal merender halaman presentasi:', error);
    }
  } finally {
    if (version === presentationRenderVersion) presentationRender = null;
    updatePresentationControls();
  }
}
function applyPresentationState(state) {
  if (!state) {
    presentationRenderVersion += 1;
    presentationRender?.cancel?.();
    presentationLoadingTask?.destroy();
    presentationDocument = null;
    presentationLoadingTask = null;
    presentationDocumentId = null;
    presentationState = null;
    screenMaterial.map = null;
    screenMaterial.color.set('#eee9d8');
    screenMaterial.needsUpdate = true;
    paintPresentationCanvas();
    updatePresentationControls();
    return;
  }
  const changedDocument = presentationState?.id !== state.id;
  presentationState = { id: state.id, pageCount: state.pageCount, page: state.page, active: !!state.active };
  if (changedDocument) {
    presentationLoadingTask?.destroy();
    presentationDocument = null;
    presentationLoadingTask = null;
    presentationDocumentId = null;
  }
  presentationError = '';
  updatePresentationControls();
  renderPresentationPage();
}
presentationFile.addEventListener('change', async () => {
  const file = presentationFile.files?.[0];
  if (!file) return;
  presentationError = '';
  presentationStatus.textContent = 'Memeriksa PDF…';
  try {
    if (file.size > 25 * 1024 * 1024) throw new Error('Ukuran PDF maksimal 25 MB.');
    const pdfjsLib = await getPdfJs();
    const localLoadingTask = pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    const localDocument = await localLoadingTask.promise;
    const pageCount = localDocument.numPages;
    await localLoadingTask.destroy();
    if (pageCount > 300) throw new Error('Presentasi dibatasi hingga 300 halaman.');
    presentationStatus.textContent = 'Mengunggah…';
    await network.uploadPresentation(file, pageCount);
    presentationError = '';
    if (touchControls) setPresentationPanelExpanded(false);
  } catch (error) {
    presentationError = error?.message || 'PDF gagal dibuka.';
    updatePresentationControls();
  } finally { presentationFile.value = ''; }
});
presentationPrevious.addEventListener('click', () => network.controlPresentation('previous'));
presentationNext.addEventListener('click', () => network.controlPresentation('next'));
presentationToggle.addEventListener('click', () => network.controlPresentation(presentationState?.active ? 'close' : 'open'));
network.addEventListener('presentation_state', event => applyPresentationState(event.detail.presentation));
let gameStarted = false;
let cctvMode = false;
let lastPresentationContext = null;
let savedPlayerCamera = null;
let savedPlayerYaw = 0;
let savedPlayerPitch = 0;
let cctvHelpUntil = 0;
let cctvHelpTimer = null;
let chatHadPointerLock = false;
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
      controlsLabel.innerHTML = '<span>sentuh kiri bawah untuk bergerak</span><i></i><span>geser layar untuk melihat</span><i></i><kbd>V</kbd><span>kamera CCTV</span>';
  hintKey.textContent = 'TAP';
}
const playerControlsMarkup = controlsLabel.innerHTML;
document.querySelector('#close-board').addEventListener('click', closeBoard);
function syncMicToggle() {
  const enabled = classroomAudio.micEnabled;
  const available = gameStarted && ['teacher', 'player'].includes(networkRole) && !overlaysOpen();
  const label = enabled ? 'Matikan mikrofon' : 'Nyalakan mikrofon';
  micToggle.hidden = !available;
  micToggle.disabled = !network.connected;
  micToggle.setAttribute('aria-pressed', String(enabled));
  micToggle.setAttribute('aria-label', label);
  micToggle.title = label;
  micToggleLabel.textContent = enabled ? 'Mic aktif' : 'Mic mati';
  const micShortcutState = controlsLabel.querySelector('#mic-shortcut-state');
  if (micShortcutState) micShortcutState.textContent = enabled ? 'mic aktif' : 'mic mati';
}
function showAudioStatus(message) {
  audioStatus.textContent = message;
  audioStatus.hidden = false;
  clearTimeout(audioStatusTimer);
  audioStatusTimer = setTimeout(() => { audioStatus.hidden = true; }, 4200);
}
function applySpeakerState(peerId, speaking) {
  speakingPeers.set(peerId, speaking);
  if (peerId === network.sessionToken) {
    if (localCctvAvatar?.voiceIndicator) localCctvAvatar.voiceIndicator.visible = speaking;
    return;
  }
  const peer = classroomAudio.peers.get(peerId);
  if (!peer) return;
  const sceneId = peer.role === 'teacher' ? 'teacher' : peer.role === 'player' ? `player:${peer.id}` : null;
  if (sceneId) remotePlayers.setPeerSpeaking(sceneId, speaking);
}
classroomAudio.addEventListener('speaking', event => applySpeakerState(event.detail.peerId, event.detail.speaking));
classroomAudio.addEventListener('mic_state', () => syncMicToggle());
classroomAudio.addEventListener('audio_error', event => showAudioStatus(event.detail.message));
micToggle.addEventListener('click', async () => {
  micToggle.disabled = true;
  await classroomAudio.toggleMicrophone();
  syncMicToggle();
  updatePresentationControls();
});
function showCctvHelp() {
  cctvHelpUntil = performance.now() + 5000;
  clearTimeout(cctvHelpTimer);
  cctvHelpTimer = setTimeout(() => {
    if (performance.now() >= cctvHelpUntil) cctvHelp.hidden = true;
  }, 5000);
}
function syncPlayingState() {
  const playing = touchControls ? gameStarted : document.pointerLockElement === renderer.domElement;
  roomBadge.hidden = !gameStarted || overlaysOpen();
  hud.hidden = !gameStarted || overlaysOpen();
  start.hidden = gameStarted;
  moveStick.hidden = !touchControls || !gameStarted || cctvMode || !!playerEntry || overlaysOpen();
  jumpButton.hidden = !touchControls || !gameStarted || cctvMode || !!playerEntry || isSeated || overlaysOpen();
  viewToggle.hidden = !gameStarted || networkRole === 'cctv' || !!playerEntry || overlaysOpen();
  endSessionButton.hidden = networkRole !== 'teacher' || !gameStarted || !!playerEntry || overlaysOpen();
  helpToggle.hidden = touchControls || !gameStarted || overlaysOpen() || !!playerEntry || document.pointerLockElement === renderer.domElement;
  chatToggle.hidden = !gameStarted || !['teacher', 'player'].includes(networkRole) || !!playerEntry || overlaysOpen() || !chatComposer.hidden;
  chatToggle.setAttribute('aria-expanded', String(!chatComposer.hidden));
  const viewLabel = cctvMode ? 'Kembali ke POV pemain' : 'Kamera CCTV';
  viewToggle.querySelector('.view-toggle-label').textContent = viewLabel;
  viewToggle.setAttribute('aria-label', viewLabel);
  viewToggle.title = viewLabel;
  viewToggle.setAttribute('aria-pressed', String(cctvMode));
  controlsLabel.innerHTML = cctvMode
    ? (touchControls ? '<span>geser untuk menoleh</span><i></i><span>cubit untuk zoom</span>' : `<span class="control-group"><span>seret untuk menoleh</span></span><i></i><span class="control-group"><span>scroll untuk zoom</span></span>${networkRole === 'cctv' ? '' : '<i></i><span class="control-group"><kbd>V</kbd><span>kembali</span></span><i></i><span class="control-group"><kbd>M</kbd><span id="mic-shortcut-state">mic mati</span></span>'}`)
    : playerControlsMarkup;
  syncMicToggle();
  cctvHelp.hidden = !cctvMode || overlaysOpen() || performance.now() >= cctvHelpUntil;
  cctvHelp.textContent = touchControls ? 'Geser untuk menoleh · cubit untuk zoom' : 'Seret untuk menoleh · scroll untuk zoom';
  document.body.classList.toggle('cctv-mode', cctvMode);
  document.body.classList.toggle('playing', playing && !cctvMode && !overlaysOpen());
  updatePresentationControls();
}
function setChatComposer(open, restorePointerLock = true) {
  if (open && (!gameStarted || !['teacher', 'player'].includes(networkRole) || overlaysOpen() || playerEntry)) return;
  if (open === !chatComposer.hidden) return;
  document.body.classList.toggle('chat-open', open);
  if (open) {
    chatHadPointerLock = !touchControls && document.pointerLockElement === renderer.domElement;
    chatComposer.hidden = false;
    chatFeedback.hidden = true;
    syncPlayingState();
    chatInput.focus();
    if (chatHadPointerLock) document.exitPointerLock?.();
  } else {
    chatComposer.hidden = true;
    syncPlayingState();
    if (restorePointerLock && chatHadPointerLock) renderer.domElement.requestPointerLock?.();
    chatHadPointerLock = false;
  }
}
chatToggle.addEventListener('click', () => setChatComposer(true));
chatCancel.addEventListener('click', () => {
  chatInput.value = '';
  chatCount.textContent = `0/${MAX_CHAT_LENGTH}`;
  chatFeedback.hidden = true;
  setChatComposer(false);
});
chatInput.maxLength = MAX_CHAT_LENGTH;
chatInput.addEventListener('input', () => { chatCount.textContent = `${chatInput.value.length}/${MAX_CHAT_LENGTH}`; });
chatComposer.addEventListener('submit', event => {
  event.preventDefault();
  const text = chatInput.value.replace(/\s+/g, ' ').trim().slice(0, MAX_CHAT_LENGTH);
  if (!text) return;
  if (!network.connected) {
    chatFeedback.textContent = 'Koneksi kelas terputus.';
    chatFeedback.hidden = false;
    return;
  }
  network.sendChatMessage(text);
  chatInput.value = '';
  chatCount.textContent = `0/${MAX_CHAT_LENGTH}`;
  setChatComposer(false);
});
function setCctvMode(enabled) {
  if (networkRole === 'cctv') return;
  if (!gameStarted || overlaysOpen() || enabled === cctvMode) return;
  if (enabled) {
    stopJump();
    savedPlayerCamera = camera.position.clone();
    savedPlayerYaw = yaw;
    savedPlayerPitch = pitch;
    cctvMode = true;
    showCctvHelp();
    keys.clear();
    resetJoystick();
    if (!touchControls) document.exitPointerLock?.();
  } else {
    cctvMode = false;
    cctvHelpUntil = 0;
    clearTimeout(cctvHelpTimer);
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
  if (!cctvMode || !gameStarted || overlaysOpen()) return;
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
helpToggle.addEventListener('click', (event) => {
  event.preventDefault();
  event.stopPropagation();
  openControlsGuide();
});
closeControlsButton.addEventListener('click', () => closeControlsGuide());
endSessionButton.addEventListener('click', (event) => {
  event.preventDefault();
  event.stopPropagation();
  openEndSessionConfirm();
});
confirmEndButton.addEventListener('click', confirmEndSession);
cancelEndSessionButton.addEventListener('click', closeEndSessionConfirm);
dismissEndSessionButton.addEventListener('click', closeEndSessionConfirm);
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
function openControlsGuide() {
  if (!gameStarted || !modal.hidden || !readerModal.hidden || !controlsModal.hidden) return;
  keys.clear();
  resetJoystick();
  document.exitPointerLock?.();
  controlsModal.hidden = false;
  syncPlayingState();
  closeControlsButton.focus({ preventScroll: true });
}
function closeControlsGuide() {
  if (controlsModal.hidden) return;
  controlsModal.hidden = true;
  syncPlayingState();
  if (!cctvMode) resumeGame();
}
function openEndSessionConfirm() {
  if (networkRole !== 'teacher' || !gameStarted || overlaysOpen()) return;
  keys.clear();
  resetJoystick();
  document.exitPointerLock?.();
  endSessionModal.hidden = false;
  syncPlayingState();
  confirmEndButton.focus({ preventScroll: true });
}
function closeEndSessionConfirm() {
  if (endSessionModal.hidden) return;
  endSessionModal.hidden = true;
  syncPlayingState();
  if (!cctvMode) resumeGame();
}
function confirmEndSession() {
  if (networkRole !== 'teacher' || !network.connected) { closeEndSessionConfirm(); return; }
  endSessionModal.hidden = true;
  syncPlayingState();
  network.endRoom();
}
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
  if (cctvMode) showCctvHelp();
  roomBadge.dataset.role = networkRole;
  roomBadge.hidden = false;
  roomBadge.textContent = networkRole === 'teacher' ? `GURU · KODE ${message.code}` : networkRole === 'player' ? `PEMAIN · KELAS ${message.code}` : message.full ? `KELAS PENUH · CCTV · ${message.code}` : `CCTV · KELAS ${message.code}`;
  applyPresentationState(message.presentation || null);
  start.hidden = true;
  if (networkRole === 'player' && message.player) {
    const { seat, id } = message.player;
    const name = message.player.name || network.playerName || 'Pemain';
    networkPlayer = { id, name, appearance: message.player.appearance || randomizeAppearance(true, name), seat };
    const localSeat = studentSeats.find(candidate => candidate.x === seat.x && candidate.z === seat.z) || seat;
    if (message.player.pose?.anim === 'entering') startPlayerEntry(localSeat);
    else {
      seatedChair = localSeat; isSeated = true; yaw = localSeat.yaw || 0; pitch = 0;
      camera.position.set(localSeat.x, seatedCameraY(localSeat), localSeat.z);
      classroomStudents.setSeatOccupied(localSeat, true);
    }
  }
  if (networkRole) restoreBoardStrokes(message.boardStrokes || []);
  if (message.state) applyTeacherSnapshot(message.state);
  syncRemotePlayers(message.players || []);
  syncPlayerSeatReservations(message.players || []);
  if (networkRole === 'cctv') { cctvYawOffset = 0; cctvPitchOffset = 0; cctvFov = 84; }
  syncPlayingState();
}
network.addEventListener('room_joined', event => enterNetworkRoom(event.detail));
network.addEventListener('teacher_state', event => applyTeacherSnapshot(event.detail.state));
network.addEventListener('player_joined', event => { syncRemotePlayer(event.detail.player); syncPlayerSeatReservations([...networkPlayers.values()]); });
network.addEventListener('player_state', event => { syncRemotePlayer(event.detail.player); syncPlayerSeatReservations([...networkPlayers.values()]); });
network.addEventListener('player_presence', event => {
  remotePlayers.setPeerOnline(`player:${event.detail.playerId}`, event.detail.connected);
});
network.addEventListener('player_left', event => {
  remotePlayers.removePeer(`player:${event.detail.playerId}`);
  speakingPeers.delete(event.detail.playerId);
  networkPlayers.delete(event.detail.playerId);
  enteringNetworkPlayers.delete(event.detail.playerId);
  classroomStudents.setExternalEntrants(enteringNetworkPlayers.size);
  syncPlayerSeatReservations([...networkPlayers.values()]);
});
network.addEventListener('board_operation', event => applyBoardOperation(event.detail.operation));
network.addEventListener('curtain_state', event => classroomCurtains.setOpen(event.detail.index, event.detail.open));
network.addEventListener('chat_message', event => receiveChatMessage(event.detail));
network.addEventListener('chat_error', event => {
  chatFeedback.textContent = event.detail.message || 'Pesan tidak dapat dikirim.';
  chatFeedback.hidden = false;
  setTimeout(() => { chatFeedback.hidden = true; }, 3200);
});
network.addEventListener('board_error', event => {
  restoreBoardStrokes(event.detail.boardStrokes || []);
  lobbyStatus.textContent = event.detail.message;
});
network.addEventListener('peer_presence', event => {
  if (networkRole === 'teacher') {
    const { players = 0, cctv = 0 } = event.detail.peers || {};
    lobbyStatus.textContent = `${players} pemain · ${cctv} penonton CCTV`;
  }
});
network.addEventListener('error', event => { lobbyStatus.textContent = event.detail.message; start.hidden = false; });
network.addEventListener('disconnect', () => { if (networkRole) lobbyStatus.textContent = 'Koneksi terputus. Mencoba menyambungkan kembali…'; });
network.addEventListener('room_closed', (event) => {
  const wasTeacher = networkRole === 'teacher';
  const reason = event.detail?.reason;
  networkRole = null; gameStarted = false; cctvMode = false; speakingPeers.clear();
  focusedSurfaceKind = null; availableSurfaceKind = null; directlyViewedSurfaceKind = null; surfaceFocus.hidden = true;
  applyPresentationState(null);
  roomBadge.hidden = true; start.hidden = false;
  lobbyStatus.textContent = reason === 'teacher_ended'
    ? (wasTeacher ? 'Kelas telah diakhiri.' : 'Kelas diakhiri oleh guru.')
    : 'Kelas ditutup karena guru terputus.';
  syncPlayingState();
});
createClassButton.addEventListener('click', () => { classroomAudio.preparePlayback(); lobbyStatus.textContent = 'Membuat kelas…'; network.createRoom(); });
joinClassForm.addEventListener('submit', event => { event.preventDefault(); const code = classCodeInput.value.trim().toUpperCase(); if (code.length !== 6) { lobbyStatus.textContent = 'Masukkan kode kelas 6 karakter.'; return; } const mode = event.submitter?.value === 'cctv' ? 'cctv' : 'player'; classroomAudio.preparePlayback(); lobbyStatus.textContent = 'Menghubungkan ke kelas…'; network.joinRoom(code, playerNameInput.value.trim(), mode); });
network.resumeSaved();
renderer.domElement.addEventListener('click', () => {
  if (!touchControls && gameStarted && !cctvMode && document.pointerLockElement !== renderer.domElement && !overlaysOpen()) {
    renderer.domElement.requestPointerLock?.();
  }
});
document.addEventListener('pointerlockchange', () => {
  syncPlayingState();
});
let isSeated = false;
let seatedChair = null;
document.addEventListener('keydown', (event) => {
  if (studioMode) return;
  if (event.code === 'KeyE' && event.repeat) return;
  if (event.code === 'KeyV' && event.repeat) return;
  if (event.code === 'KeyM' && event.repeat) return;
  if (event.code === 'Enter' && event.repeat) return;
  if (event.code === 'KeyF' && event.repeat) return;
  if (event.code === 'KeyH' && event.repeat) return;
  if (event.code === 'Escape' && !endSessionModal.hidden) { event.preventDefault(); closeEndSessionConfirm(); return; }
  if (event.code === 'Escape' && !controlsModal.hidden) { event.preventDefault(); closeControlsGuide(); return; }
  if (event.code === 'Escape' && !chatComposer.hidden) { event.preventDefault(); chatCancel.click(); return; }
  if (event.code === 'Escape' && focusedSurfaceKind) { event.preventDefault(); toggleSurfaceFocus(); return; }
  if (event.code === 'Escape' && !modal.hidden) closeBoard();
  if (event.code === 'Escape' && !readerModal.hidden) learning.close();
  const target = event.target;
  const isEditingText = target instanceof HTMLElement && (
    target.matches('input, textarea, select') || target.isContentEditable
  );
  if (!isEditingText && gameStarted && event.code === 'KeyF' && (availableSurfaceKind || focusedSurfaceKind)) {
    event.preventDefault();
    toggleSurfaceFocus();
    return;
  }
  if (!isEditingText && gameStarted && event.code === 'KeyH' && modal.hidden && readerModal.hidden && chatComposer.hidden) {
    event.preventDefault();
    if (controlsModal.hidden) openControlsGuide(); else closeControlsGuide();
    return;
  }
  if (!isEditingText && event.code === 'Enter' && gameStarted && ['teacher', 'player'].includes(networkRole) && chatComposer.hidden && !overlaysOpen() && !playerEntry) {
    event.preventDefault();
    setChatComposer(true);
    return;
  }
  const overlayOpen = overlaysOpen();
  if (isEditingText || !gameStarted) return;
  // Mode CCTV melepas pointer lock, jadi tombol V harus tetap bisa keluar tanpa lock.
  if (!overlayOpen && !playerEntry && event.code === 'KeyV' && networkRole !== 'cctv'
    && (cctvMode || touchControls || document.pointerLockElement === renderer.domElement)) {
    event.preventDefault();
    setCctvMode(!cctvMode);
    return;
  }
  if (!touchControls && document.pointerLockElement !== renderer.domElement) return;
  if (!overlayOpen && !playerEntry && !cctvMode && ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)) { keys.add(event.code); event.preventDefault(); }
  if (!overlayOpen && !playerEntry && event.code === 'KeyM' && ['teacher', 'player'].includes(networkRole)) {
    event.preventDefault(); micToggle.click();
  }
  if (!overlayOpen && !playerEntry && !cctvMode && event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) triggerJump();
  }
  if (!overlayOpen && !playerEntry && event.code === 'KeyE') activateContextAction();
});
document.addEventListener('keyup', (event) => keys.delete(event.code));
document.addEventListener('mousemove', (event) => {
  if (touchControls || document.pointerLockElement !== renderer.domElement || overlaysOpen()) return;
  yaw -= event.movementX * 0.0022;
  pitch = THREE.MathUtils.clamp(pitch - event.movementY * 0.0018, -1.15, 1.15);
});
let yaw = 0, pitch = 0, nearBoard = false, nearBook = null, nearChair = null, nearCurtain = null;
function seatedAvatarRootY(seat) {
  return seat?.x === 4.9 && seat?.z === -5.75 ? TEACHER_SEATED_AVATAR_ROOT_Y : SEATED_AVATAR_ROOT_Y;
}
function floorHeightAt(x, z) {
  if (x < -5.75 || x > 5.75 || z < -7 || z > TEACHING_RAMP_END_Z) return 0;
  if (z <= TEACHING_PLATFORM_END_Z) return TEACHING_PLATFORM_HEIGHT;
  const rampProgress = (TEACHING_RAMP_END_Z - z) / (TEACHING_RAMP_END_Z - TEACHING_PLATFORM_END_Z);
  return TEACHING_PLATFORM_HEIGHT * rampProgress;
}
function seatedCameraY(seat) {
  return 1.48 + (seat?.x === 4.9 && seat?.z === -5.75 ? TEACHING_PLATFORM_HEIGHT : 0);
}
const clock = new THREE.Clock();
function startPlayerEntry(seat) {
  const aisleZ = seat.z + 0.65;
  const sideX = seat.x - Math.sign(seat.x) * 0.72;
  playerEntry = { seat, path: [{ x: 0, z: aisleZ }, { x: sideX, z: aisleZ }, { x: sideX, z: seat.z }, { x: seat.x, z: seat.z }], waypoint: 0 };
  keys.clear(); resetJoystick();
  isSeated = false; seatedChair = seat; yaw = 0; pitch = 0;
  camera.position.set(0, 1.65, CLASSROOM_REAR_Z - 0.85);
  if (networkPlayer?.id) enteringNetworkPlayers.add(networkPlayer.id);
  classroomStudents.setExternalEntrants(enteringNetworkPlayers.size);
}
function updatePlayerEntry(dt) {
  if (!playerEntry) return;
  const target = playerEntry.path[playerEntry.waypoint];
  if (!target) {
    const seat = playerEntry.seat;
    camera.position.set(seat.x, seatedCameraY(seat), seat.z);
    yaw = seat.yaw || 0; pitch = 0; isSeated = true; seatedChair = seat;
    classroomStudents.setSeatOccupied(seat, true);
    playerEntry = null;
    if (networkPlayer?.id) enteringNetworkPlayers.delete(networkPlayer.id);
    classroomStudents.setExternalEntrants(enteringNetworkPlayers.size);
    syncPlayingState();
    return;
  }
  const dx = target.x - camera.position.x;
  const dz = target.z - camera.position.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.06) { playerEntry.waypoint += 1; return; }
  const step = Math.min(distance, 1.85 * dt);
  const targetYaw = Math.atan2(-dx, -dz);
  const turn = THREE.MathUtils.euclideanModulo(targetYaw - yaw + Math.PI, Math.PI * 2) - Math.PI;
  yaw += turn * Math.min(1, dt * 9);
  const nextX = camera.position.x + dx / distance * step;
  const nextZ = camera.position.z + dz / distance * step;
  const ignoredSeat = playerEntry.seat;
  if (canWalkTo(nextX, nextZ, 0.28, ignoredSeat)) {
    camera.position.x = nextX;
    camera.position.z = nextZ;
  } else {
    if (canWalkTo(nextX, camera.position.z, 0.28, ignoredSeat)) camera.position.x = nextX;
    if (canWalkTo(camera.position.x, nextZ, 0.28, ignoredSeat)) camera.position.z = nextZ;
  }
}
function applyPendingChat(peerId) {
  const pending = pendingChatMessages.get(peerId);
  if (!pending) return;
  if (remotePlayers.setPeerChatMessage(peerId, pending.text, pending.time, CHAT_BUBBLE_DURATION)) pendingChatMessages.delete(peerId);
}
function receiveChatMessage(message) {
  if (!message?.id || typeof message.text !== 'string') return;
  const text = message.text.replace(/\s+/g, ' ').trim().slice(0, MAX_CHAT_LENGTH);
  if (!text) return;
  if (message.id === network.sessionToken) {
    localChatMessage = text;
    localChatUntil = clock.elapsedTime + CHAT_BUBBLE_DURATION;
    return;
  }
  const peerId = message.role === 'teacher' ? 'teacher' : message.role === 'player' ? `player:${message.id}` : null;
  if (!peerId) return;
  const sentAt = clock.elapsedTime;
  if (!remotePlayers.setPeerChatMessage(peerId, text, sentAt, CHAT_BUBBLE_DURATION)) {
    pendingChatMessages.set(peerId, { text, time: sentAt });
  }
}
function applyTeacherSnapshot(state) {
  if (!state?.teacher) return;
  const teacher = state.teacher;
  if (networkRole !== 'teacher') {
    const nextTeacherSeat = teacher.anim === 'sit'
      ? studentSeats.find(seat => seat.x === teacher.x && seat.z === teacher.z) || null
      : null;
    if (networkTeacherSeat && (!nextTeacherSeat || networkTeacherSeat.x !== nextTeacherSeat.x || networkTeacherSeat.z !== nextTeacherSeat.z)) {
      classroomStudents.setSeatOccupied(networkTeacherSeat, false);
    }
    if (nextTeacherSeat && (!networkTeacherSeat || networkTeacherSeat.x !== nextTeacherSeat.x || networkTeacherSeat.z !== nextTeacherSeat.z)) {
      classroomStudents.setSeatOccupied(nextTeacherSeat, true);
    }
    networkTeacherSeat = nextTeacherSeat;
    const pose = { id: 'teacher', x: teacher.x, y: teacher.y || 0, z: teacher.z, yaw: teacher.yaw, pitch: teacher.pitch, anim: teacher.anim || (teacher.moving ? 'walk' : 'idle') };
    if (remotePlayers.peers.has('teacher')) remotePlayers.updatePeerPose(pose);
    else remotePlayers.upsertPeer({ ...pose, name: 'Guru', appearance: teacherAppearance });
    applyPendingChat('teacher');
    const audioPeer = [...classroomAudio.peers.values()].find(peer => peer.role === 'teacher');
    if (audioPeer) remotePlayers.setPeerSpeaking('teacher', speakingPeers.get(audioPeer.id) || false);
  }
  remoteClassroomState = state.classroom || null;
  if (remoteClassroomState) {
    classroomCurtains.applyNetworkState(remoteClassroomState.curtains);
    if (networkRole !== 'teacher') classroomStudents.applyNetworkState(remoteClassroomState);
  }
}
function syncRemotePlayer(player) {
  if (!player?.id) return;
  syncNetworkPlayerEntry(player);
  if (networkRole === 'player' && player.id === networkPlayer?.id) return;
  const previous = networkPlayers.get(player.id);
  const pose = player.pose || {};
  const peerId = `player:${player.id}`;
  const remotePose = { id: peerId, x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, pitch: pose.pitch, anim: pose.anim === 'entering' ? 'walk' : pose.anim || 'idle', connected: player.connected !== false };
  if (!previous) {
    remotePlayers.upsertPeer({ ...remotePose, name: player.name, appearance: sanitizeAppearance(player.appearance || { name: player.name }) });
  } else {
    if (player.appearance && !previous.appearance) remotePlayers.updatePeerProfile(peerId, player.name, sanitizeAppearance(player.appearance));
    remotePlayers.updatePeerPose(remotePose);
  }
  networkPlayers.set(player.id, player);
  remotePlayers.setPeerSpeaking(peerId, speakingPeers.get(player.id) || false);
  applyPendingChat(peerId);
}
function syncRemotePlayers(players) {
  const seen = new Set();
  for (const player of players) { seen.add(player.id); syncRemotePlayer(player); }
  for (const id of networkPlayers.keys()) {
    if (seen.has(id) || (networkRole === 'player' && id === networkPlayer?.id)) continue;
    remotePlayers.removePeer(`player:${id}`); networkPlayers.delete(id); enteringNetworkPlayers.delete(id);
  }
  classroomStudents.setExternalEntrants(enteringNetworkPlayers.size);
}
function updateLocalCctvAvatar(dt, time) {
  const shouldShow = cctvMode && savedPlayerCamera && ['teacher', 'player'].includes(networkRole);
  if (!shouldShow) {
    if (localCctvAvatar) localCctvAvatar.root.visible = false;
    return;
  }

  const name = networkRole === 'teacher' ? 'Guru' : networkPlayer?.name || 'Pemain';
  const appearance = networkRole === 'teacher' ? teacherAppearance : networkPlayer?.appearance;
  if (!appearance) return;
  const key = `${networkRole}:${name}:${JSON.stringify(appearance)}`;
  if (localCctvAvatarKey !== key) {
    if (localCctvAvatar) {
      scene.remove(localCctvAvatar.root);
      localCctvAvatar.voiceIndicator?.material.map?.dispose();
      localCctvAvatar.voiceIndicator?.material.dispose();
      localCctvAvatar.chatBubble?.dispose();
      localCctvAvatar.dispose();
    }
    localCctvAvatar = buildCharacterAvatarRig(appearance, { scale: CLASSROOM_AVATAR_SCALE, castShadow: true });
    const nameplate = createCharacterNameplate(name, appearance, CLASSROOM_AVATAR_SCALE);
    if (nameplate) localCctvAvatar.root.add(nameplate);
    localCctvAvatar.voiceIndicator = createVoiceIndicator(localCctvAvatar.root, appearance, CLASSROOM_AVATAR_SCALE, nameplate);
    localCctvAvatar.chatBubble = createChatBubble(localCctvAvatar.root, localCctvAvatar.voiceIndicator, CLASSROOM_AVATAR_SCALE);
    localCctvAvatar.chatMessage = null;
    scene.add(localCctvAvatar.root);
    localCctvAvatarKey = key;
  }

  localCctvAvatar.root.visible = true;
  localCctvAvatar.voiceIndicator.visible = speakingPeers.get(network.sessionToken) || false;
  const currentChatMessage = time < localChatUntil ? localChatMessage : null;
  if (currentChatMessage !== localCctvAvatar.chatMessage) {
    if (currentChatMessage) localCctvAvatar.chatBubble.setMessage(currentChatMessage);
    else localCctvAvatar.chatBubble.hide();
    localCctvAvatar.chatMessage = currentChatMessage;
  }
  localCctvAvatar.root.position.set(savedPlayerCamera.x, isSeated ? seatedAvatarRootY(seatedChair) : floorHeightAt(savedPlayerCamera.x, savedPlayerCamera.z), savedPlayerCamera.z);
  localCctvAvatar.applyPose({ dt, t: time, yaw: savedPlayerYaw, pitch: savedPlayerPitch, anim: isSeated ? 'sit' : 'idle' });
}
function syncNetworkPlayerEntry(player) {
  if (!player?.id) return;
  if (player.pose?.anim === 'entering') enteringNetworkPlayers.add(player.id);
  else enteringNetworkPlayers.delete(player.id);
  classroomStudents.setExternalEntrants(enteringNetworkPlayers.size);
}
function syncPlayerSeatReservations(players) {
  const desired = new Map();
  if (networkRole !== 'cctv') {
    for (const player of players) {
      if (networkRole === 'player' && player.id === networkPlayer?.id) continue;
      if (player.seat) desired.set(player.id, player.seat);
    }
  }
  for (const [id, oldSeat] of networkPlayerSeats) {
    const nextSeat = desired.get(id);
    if (!nextSeat || nextSeat.x !== oldSeat.x || nextSeat.z !== oldSeat.z) classroomStudents.setSeatOccupied(oldSeat, false);
  }
  for (const [id, seat] of desired) {
    const oldSeat = networkPlayerSeats.get(id);
    if (!oldSeat || oldSeat.x !== seat.x || oldSeat.z !== seat.z) classroomStudents.setSeatOccupied(seat, true);
  }
  networkPlayerSeats.clear();
  for (const [id, seat] of desired) networkPlayerSeats.set(id, seat);
}
function triggerJump() {
  const playing = touchControls ? gameStarted : document.pointerLockElement === renderer.domElement;
  if (!playing || cctvMode || playerEntry || isSeated || overlaysOpen() || jumpStartedAt !== null) return;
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
  camera.position.y = (isSeated ? seatedCameraY(seatedChair) : 1.65 + floorHeightAt(camera.position.x, camera.position.z)) + jumpOffset;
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
  if (playerEntry) return;
  if (overlaysOpen()) return;
  if (focusedSurfaceKind) {
    toggleSurfaceFocus();
    return;
  }
  if (directlyViewedSurfaceKind === 'screen' || (availableSurfaceKind === 'board' && !nearBoard && directlyViewedSurfaceKind === 'board')) {
    toggleSurfaceFocus();
    return;
  }
  if (nearBoard && !isSeated && !playerEntry && ['teacher', 'player'].includes(networkRole)) {
    keys.clear(); modal.hidden = false; document.exitPointerLock?.(); refreshBoardTexture(); syncPlayingState();
  } else if (nearBook) {
    learning.openCatalog();
  } else if (nearCurtain !== null) {
    const open = classroomCurtains.toggle(nearCurtain);
    if (open !== null) network.toggleCurtain(nearCurtain);
  } else if (nearChair || isSeated) {
    if (isSeated) {
      const exitPosition = findSeatExitPosition(seatedChair);
      if (!exitPosition) return;
      stopJump();
      classroomStudents.setSeatOccupied(seatedChair, false);
      camera.position.set(exitPosition.x, 1.65 + floorHeightAt(exitPosition.x, exitPosition.z), exitPosition.z);
      isSeated = false; seatedChair = null;
    } else {
      stopJump();
      seatedChair = nearChair;
      classroomStudents.setSeatOccupied(seatedChair, true);
      camera.position.set(seatedChair.x, seatedCameraY(seatedChair), seatedChair.z);
      yaw = seatedChair.yaw; pitch = 0; isSeated = true;
    }
    syncPlayingState();
  } else if (availableSurfaceKind) toggleSurfaceFocus();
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
  moveStick.classList.add('is-idle');
  moveStick.style.left = '';
  moveStick.style.top = '';
  moveStick.style.bottom = '';
}
function beginJoystick(event, floating = false) {
  if (joystickPointerId !== null) return;
  if (moveStick.hidden) return;
  event.preventDefault();
  if (floating) event.stopPropagation();
  if (floating) {
    const size = moveStick.offsetWidth;
    const centerX = THREE.MathUtils.clamp(event.clientX, size / 2, innerWidth - size / 2);
    const centerY = THREE.MathUtils.clamp(event.clientY, size / 2, innerHeight - size / 2);
    moveStick.style.left = `${centerX - size / 2}px`;
    moveStick.style.top = `${centerY - size / 2}px`;
    moveStick.style.bottom = 'auto';
  }
  joystickPointerId = event.pointerId;
  moveStick.classList.remove('is-idle');
  moveStick.classList.add('is-active');
  moveStick.setPointerCapture(event.pointerId);
  updateJoystick(event.clientX, event.clientY);
}
moveStick.addEventListener('pointerdown', event => beginJoystick(event));
moveStick.addEventListener('pointermove', (event) => {
  if (event.pointerId !== joystickPointerId) return;
  event.preventDefault(); updateJoystick(event.clientX, event.clientY);
});
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) moveStick.addEventListener(eventName, (event) => {
  if (event.pointerId === joystickPointerId) resetJoystick();
});
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || !touchControls || !gameStarted || cctvMode || overlaysOpen()) return;
  if (playerEntry) return;
  if (event.clientX <= innerWidth * 0.5 && event.clientY >= innerHeight * (2 / 3)) {
    beginJoystick(event, true);
    return;
  }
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

const studio = studioMode
  ? mountStudio({
    scene, camera, renderer, entryDoor, curtains: classroomCurtains, floorHeightAt, boardCanvas, boardTexture, boardColor,
    rear: CLASSROOM_REAR_Z, platform: TEACHING_PLATFORM_HEIGHT,
  })
  : null;

function animate(now) {
  requestAnimationFrame(animate);
  if (now - lastFrame < 33) return; // Cap rendering to about 30 fps for older PCs.
  lastFrame = now;
  const elapsed = clock.getDelta();
  const dt = Math.min(elapsed, 0.05);
  if (studio) {
    studio.update(Math.min(elapsed, 0.5));
    studio.render();
    return;
  }
  classroomStudents.update(dt, clock.elapsedTime);
  classroomCurtains.update(dt);
  remotePlayers.step(dt, clock.elapsedTime);
  updateLocalCctvAvatar(dt, clock.elapsedTime);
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
    camera.rotation.order = 'YXZ'; camera.rotation.y = yaw; camera.rotation.x = pitch;
  }
  if (networkRole === 'player' && playerEntry && !cctvMode) {
    updatePlayerEntry(dt);
    camera.rotation.order = 'YXZ'; camera.rotation.y = yaw; camera.rotation.x = pitch;
  }
  forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)); right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  direction.set(0, 0, 0);
  const moveForward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + joystickY;
  const moveRight = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + joystickX;
  direction.addScaledVector(forward, moveForward).addScaledVector(right, moveRight);
  if (gameStarted && !cctvMode && !playerEntry && direction.lengthSq() && !isSeated) {
    direction.normalize().multiplyScalar(3.3 * dt);
    const nextX = THREE.MathUtils.clamp(camera.position.x + direction.x, -5.55, 5.55);
    const nextZ = THREE.MathUtils.clamp(camera.position.z + direction.z, -6.55, CLASSROOM_REAR_Z - 0.45);
    if (canWalkTo(nextX, camera.position.z)) camera.position.x = nextX;
    if (canWalkTo(camera.position.x, nextZ)) camera.position.z = nextZ;
  }
  if (!cctvMode) updateJump(clock.elapsedTime);
  const presentationContext = `${networkRole}:${cctvMode}:${isSeated && seatedChair === teacherSeat}:${camera.position.z <= TEACHING_PLATFORM_END_Z}:${overlaysOpen()}`;
  if (presentationContext !== lastPresentationContext) {
    if (touchControls && lastPresentationContext !== null) setPresentationPanelExpanded(false);
    lastPresentationContext = presentationContext;
    updatePresentationControls();
  }
  const actorPosition = cctvMode && savedPlayerCamera ? savedPlayerCamera : camera.position;
  const actorYaw = cctvMode ? savedPlayerYaw : yaw;
  const actorPitch = cctvMode ? savedPlayerPitch : pitch;
  const actorMoving = !cctvMode && direction.lengthSq() > 0.001;
  if (networkRole === 'teacher' && now - lastNetworkPublish > 100) {
    lastNetworkPublish = now;
    network.publishState({
      teacher: { x: actorPosition.x, y: isSeated ? seatedAvatarRootY(seatedChair) : floorHeightAt(actorPosition.x, actorPosition.z) + (cctvMode ? 0 : jumpOffset), z: actorPosition.z, yaw: actorYaw, pitch: actorPitch, moving: actorMoving, anim: isSeated ? 'sit' : !cctvMode && jumpOffset > 0.04 ? 'jump' : actorMoving ? 'walk' : 'idle' },
      classroom: { ...classroomStudents.getNetworkState(), curtains: classroomCurtains.getNetworkState() },
    });
  } else if (networkRole === 'player' && networkPlayer && now - lastNetworkPublish > 100) {
    lastNetworkPublish = now;
    network.publishPlayerState({
      name: networkPlayer.name,
      appearance: networkPlayer.appearance,
      pose: {
        x: actorPosition.x, y: isSeated ? seatedAvatarRootY(seatedChair) : floorHeightAt(actorPosition.x, actorPosition.z) + (cctvMode ? 0 : jumpOffset), z: actorPosition.z, yaw: actorYaw, pitch: actorPitch,
        anim: playerEntry ? 'entering' : isSeated ? 'sit' : !cctvMode && jumpOffset > 0.04 ? 'jump' : actorMoving ? 'walk' : 'idle',
      },
    });
  }
  centerRay.setFromCamera(new THREE.Vector2(0, 0), camera);
  const targetedSurface = centerRay.intersectObjects([boardSurface, ...projectorScreens], false)[0]?.object;
  const insideTeachingPlatform = camera.position.z <= TEACHING_PLATFORM_END_Z;
  directlyViewedSurfaceKind = null;
  if (!insideTeachingPlatform) {
    directlyViewedSurfaceKind = targetedSurface === boardSurface ? 'board' : projectorScreens.includes(targetedSurface) ? 'screen' : null;
  }
  const nextAvailableSurface = directlyViewedSurfaceKind;
  if (nextAvailableSurface !== availableSurfaceKind) {
    availableSurfaceKind = nextAvailableSurface;
    if (focusedSurfaceKind) updateFocusedSurface();
  }
  surfaceFocus.hidden = !focusedSurfaceKind || !gameStarted || overlaysOpen();
  const nearestBoardX = THREE.MathUtils.clamp(camera.position.x, -2.6, 2.6);
  const boardDistance = Math.hypot(camera.position.x - nearestBoardX, camera.position.z + 6.625);
  nearBoard = ['teacher', 'player'].includes(networkRole) && !isSeated && !playerEntry && boardDistance <= 1.5 && centerRay.intersectObject(board).length > 0;
  const bookHit = centerRay.intersectObjects(books, false)[0]?.object;
  nearBook = bookHit && camera.position.distanceTo(bookHit.position) < 2.8 ? bookHit : null;
  const windowHit = centerRay.intersectObjects(windows, false)[0];
  const canUseCurtains = ['teacher', 'player'].includes(networkRole);
  nearCurtain = canUseCurtains && windowHit && windowHit.distance < 3.2
    ? windows.indexOf(windowHit.object)
    : null;
  nearChair = null;
  if (!isSeated && !nearBoard && !nearBook && nearCurtain === null) {
    let closestDistance = 1.45;
    for (const chair of studentChairs) {
      if (networkRole === 'player' && chair === teacherSeat) continue;
      if (classroomStudents.isSeatOccupied(chair)) continue;
      const distance = Math.hypot(camera.position.x - chair.x, camera.position.z - chair.z);
      if (distance < closestDistance) { closestDistance = distance; nearChair = chair; }
    }
  }
  const focusKind = focusedSurfaceKind || availableSurfaceKind;
  hintLabel.textContent = focusedSurfaceKind
    ? 'Kembali ke kelas'
    : nearBoard
      ? 'Buka papan tulis'
      : directlyViewedSurfaceKind
        ? `Fokus ${directlyViewedSurfaceKind === 'board' ? 'papan tulis' : 'layar proyektor'}`
        : nearBook
          ? 'Baca buku'
          : nearCurtain !== null
            ? (classroomCurtains.getNetworkState()[nearCurtain] ? 'Tutup hordeng' : 'Buka hordeng')
            : isSeated
              ? 'Berdiri'
              : nearChair
                ? 'Duduk'
                : focusKind
                  ? `Fokus ${focusKind === 'board' ? 'papan tulis' : 'layar proyektor'}`
                  : '';
  const hasSurfaceAction = !!(focusedSurfaceKind || directlyViewedSurfaceKind || availableSurfaceKind);
  const noContextAction = !nearBoard && !nearBook && nearCurtain === null && !nearChair && !isSeated && !hasSurfaceAction;
  hint.hidden = (cctvMode ? !hasSurfaceAction : noContextAction) || !!playerEntry || (!touchControls && !cctvMode && document.pointerLockElement !== renderer.domElement) || (touchControls && !gameStarted) || overlaysOpen();
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); renderer.setSize(innerWidth, innerHeight); });
