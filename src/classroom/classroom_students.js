import * as THREE from 'three';
import {
  AVATAR_OPTIONS,
  buildCharacterAvatarRig,
  createCharacterNameplate,
  sanitizeAppearance,
} from '../characters/vendor/character_system.js';

const IDLE_ACTIONS = ['scratch', 'yawn', 'pen', 'look', 'stretch'];
const STUDENT_NAMES = ['Alya', 'Bima', 'Citra', 'Daffa', 'Gita', 'Hana', 'Ilham', 'Jihan', 'Kirana', 'Lala', 'Miko', 'Nadia', 'Oki', 'Putri', 'Rafi', 'Salsa', 'Tio', 'Vina', 'Wawan', 'Zahra', 'Arga', 'Dina', 'Fajar', 'Nisa'];
const CHAT_MESSAGES = [
  'Halaman berapa, ya?',
  'Ada PR buat besok?',
  'Boleh pinjam penghapus?',
  'Aku belum paham bagian ini.',
  'Jawabanmu berapa?',
  'Istirahat jam berapa?',
  'Tadi bel sudah bunyi?',
  'Catatanmu rapi banget!',
  'Pensilku jatuh, nih.',
  'Pelajaran berikutnya apa?',
  'Kamu sudah selesai?',
  'Aku suka soal yang ini.'
];
const STUDENT_SCALE = 0.09;
const CHAIR_HEIGHT = 0.48;
const ENTRY_SPEED = 1.85;
const DOOR_REST_ANGLE = 0.12;
const DOOR_OPEN_ANGLE = -1.48;
const DOOR_SWING_SPEED = 3.8;
const pencilBody = new THREE.CylinderGeometry(0.014, 0.014, 0.2, 5);
const pencilTip = new THREE.ConeGeometry(0.014, 0.05, 5);
const pencilEraser = new THREE.CylinderGeometry(0.015, 0.015, 0.035, 5);
const pencilColors = ['#e79a45', '#d86f61', '#6489b0', '#8b6fa8', '#688b70'];

function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function choose(random, items) {
  return items[Math.floor(random() * items.length)];
}

function makeStudentAppearance(random, index, name) {
  const hats = ['none', 'none', 'none', 'cap', 'beanie', 'beret'];
  const accessories = ['none', 'none', 'none', 'backpack', 'scarf', 'bowtie'];
  return sanitizeAppearance({
    name: name || `Murid ${index + 1}`,
    skin: choose(random, AVATAR_OPTIONS.skinColors.slice(0, 8)),
    hairStyle: choose(random, AVATAR_OPTIONS.hairStyles),
    hairColor: choose(random, AVATAR_OPTIONS.hairColors.slice(0, 7)),
    hatStyle: choose(random, hats),
    hatColor: choose(random, AVATAR_OPTIONS.hatColors),
    eyeStyle: choose(random, ['classic', 'classic', 'happy', 'wink', 'glasses']),
    accessory: choose(random, accessories),
    accessoryColor: choose(random, AVATAR_OPTIONS.accessoryColors),
    topStyle: choose(random, AVATAR_OPTIONS.topStyles),
    topColor: choose(random, AVATAR_OPTIONS.topColors),
    bottomStyle: choose(random, AVATAR_OPTIONS.bottomStyles),
    bottomColor: choose(random, AVATAR_OPTIONS.bottomColors),
    shoeColor: choose(random, AVATAR_OPTIONS.shoeColors),
  });
}

function makePencil(parent, color) {
  const pencil = new THREE.Group();
  const body = new THREE.Mesh(pencilBody, new THREE.MeshLambertMaterial({ color }));
  const tip = new THREE.Mesh(pencilTip, new THREE.MeshLambertMaterial({ color: '#d4b98d' }));
  const eraser = new THREE.Mesh(pencilEraser, new THREE.MeshLambertMaterial({ color: '#d98283' }));
  tip.rotation.z = Math.PI;
  tip.position.y = -0.12;
  eraser.position.y = 0.115;
  pencil.add(body, tip, eraser);
  pencil.position.set(0, -0.53, 0.08);
  pencil.visible = false;
  parent.add(pencil);
  return pencil;
}

function makeChatBubble(parent, y) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 180;
  canvas.height = 88;
  const context = canvas.getContext('2d');
  const material = new THREE.SpriteMaterial({ transparent: true, depthTest: true, depthWrite: false });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  material.map = texture;
  const sprite = new THREE.Sprite(material);
  sprite.center.set(0.5, 0);
  sprite.scale.set(0.65, 0.29, 1);
  sprite.position.y = y;
  sprite.visible = false;
  parent.add(sprite);

  function setMessage(message) {
    context.font = "600 30px 'DM Sans', sans-serif";
    const textWidth = Math.ceil(context.measureText(message).width);
    const width = Math.max(150, Math.min(500, textWidth + 48));
    canvas.width = width;
    canvas.height = 88;
    context.font = "600 30px 'DM Sans', sans-serif";
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.clearRect(0, 0, width, 88);
    context.beginPath();
    context.moveTo(23, 3);
    context.lineTo(width - 23, 3);
    context.quadraticCurveTo(width - 3, 3, width - 3, 23);
    context.lineTo(width - 3, 57);
    context.quadraticCurveTo(width - 3, 70, width - 23, 70);
    context.lineTo(width / 2 + 10, 70);
    context.lineTo(width / 2, 85);
    context.lineTo(width / 2 - 10, 70);
    context.lineTo(23, 70);
    context.quadraticCurveTo(3, 70, 3, 50);
    context.lineTo(3, 23);
    context.quadraticCurveTo(3, 3, 23, 3);
    context.closePath();
    context.fillStyle = 'rgba(247, 246, 235, 0.97)';
    context.fill();
    context.lineWidth = 3;
    context.strokeStyle = 'rgba(39, 58, 48, 0.78)';
    context.stroke();
    context.fillStyle = '#26392f';
    context.fillText(message, width / 2, 37, width - 30);
    texture.needsUpdate = true;
    sprite.scale.set((width / 88) * 0.29, 0.29, 1);
    sprite.visible = true;
  }

  return { sprite, setMessage, hide: () => { sprite.visible = false; } };
}

function sameSeat(a, b) {
  return a === b || (a?.x === b?.x && a?.z === b?.z);
}

export function createClassroomStudents(scene, seats, door) {
  const students = [];
  const occupiedSeats = new Set();
  let entryInProgress = false;
  let doorTargetAngle = DOOR_REST_ANGLE;
  let activeChatStudent = null;
  let nextChatAllowedAt = 0;

  function getFreeSeats() {
    return seats.filter((seat) => !occupiedSeats.has(seat));
  }

  function getStatus() {
    return { emptySeats: seats.length - occupiedSeats.size, entering: entryInProgress };
  }

  function addStudent(remoteData = null) {
    if (entryInProgress) return false;
    const freeSeats = getFreeSeats();
    if (!freeSeats.length) return false;

    const index = remoteData?.index ?? students.length;
    const random = makeRandom(0x51f15e + index * 7919);
    const seat = remoteData ? freeSeats.find((candidate) => sameSeat(candidate, remoteData.seat)) : choose(random, freeSeats);
    if (!seat) return false;
    const usedNames = new Set(students.map((student) => student.name));
    const availableNames = STUDENT_NAMES.filter((name) => !usedNames.has(name));
    const name = remoteData?.name || (availableNames.length ? choose(random, availableNames) : `Murid ${index + 1}`);
    const appearance = remoteData?.appearance || makeStudentAppearance(random, index, name);
    const rig = buildCharacterAvatarRig(appearance, { scale: STUDENT_SCALE, castShadow: false });
    const nameplate = createCharacterNameplate(name, appearance, STUDENT_SCALE);
    if (nameplate) rig.root.add(nameplate);
    const aisleZ = Math.min(5.95, seat.z + 0.8);
    const sideX = seat.x - Math.sign(seat.x) * 0.72;
    const start = { x: 0, z: 7.65 };
    const path = [
      { x: 0, z: 6.15 },
      { x: 0, z: aisleZ },
      { x: sideX, z: aisleZ },
      { x: sideX, z: seat.z },
      { x: seat.x, z: seat.z },
    ];
    rig.root.name = `student-${index + 1}`;
    rig.root.position.set(start.x, 0, start.z);
    scene.add(rig.root);
    const student = {
      name,
      appearance,
      seat,
      rig,
      nameplate,
      pencil: makePencil(rig.rightArm, choose(random, pencilColors)),
      chatBubble: makeChatBubble(rig.root, (nameplate?.position.y ?? 1.2) + 0.34),
      random,
      phase: random() * Math.PI * 2,
      action: null,
      actionStarted: 0,
      actionDuration: 0,
      nextActionAt: 1 + random() * 17 + index * 0.08,
      nextChatAt: null,
      chatUntil: 0,
      path,
      waypoint: 0,
      state: remoteData?.state || 'entering',
      remote: !!remoteData,
      remoteTarget: remoteData ? { ...remoteData.position } : null,
    };
    if (remoteData) {
      rig.root.position.set(remoteData.position.x, remoteData.state === 'seated' ? CHAIR_HEIGHT - 2.85 * STUDENT_SCALE : 0, remoteData.position.z);
      student.remoteYaw = remoteData.yaw || 0;
      student.waypoint = path.length;
      entryInProgress = false;
    }
    students.push(student);
    occupiedSeats.add(seat);
    if (!remoteData) { entryInProgress = true; doorTargetAngle = DOOR_OPEN_ANGLE; }
    return true;
  }

  function setSeatOccupied(seat, occupied) {
    const studentSeat = seats.find((candidate) => sameSeat(candidate, seat));
    if (!studentSeat) return;
    const occupant = students.find((candidate) => sameSeat(candidate.seat, studentSeat));
    if (occupant) return;
    if (occupied) occupiedSeats.add(studentSeat);
    else occupiedSeats.delete(studentSeat);
  }

  function updateIdle(student, dt, time) {
    if (student.chatUntil && time >= student.chatUntil) {
      student.chatBubble?.hide();
      student.chatMessage = null;
      student.chatUntil = 0;
      student.nextChatAt = time + 12 + student.random() * 24;
      if (activeChatStudent === student) {
        activeChatStudent = null;
        nextChatAllowedAt = time + 1.2 + student.random() * 1.8;
      }
    }
    if (student.nextChatAt !== null && !student.chatUntil && !activeChatStudent && time >= Math.max(student.nextChatAt, nextChatAllowedAt)) {
      activeChatStudent = student;
      student.chatMessage = choose(student.random, CHAT_MESSAGES);
      student.chatBubble?.setMessage(student.chatMessage);
      student.chatUntil = time + 2.5 + student.random() * 1.2;
    }

    if (!student.action && time >= student.nextActionAt) {
      student.action = choose(student.random, IDLE_ACTIONS);
      student.actionStarted = time;
      student.actionDuration = 1.6 + student.random() * 0.8;
      student.pencil.visible = student.action === 'pen';
    }

    if (student.action && time >= student.actionStarted + student.actionDuration) {
      student.action = null;
      student.pencil.visible = false;
      student.nextActionAt = time + 14 + student.random() * 20;
    }

    student.rig.applyPose({ dt, t: time + student.phase, yaw: 0, anim: 'sit' });
    const { action, actionStarted, actionDuration, rig } = student;
    rig.headPivot.rotation.y = 0;
    rig.headPivot.rotation.z = 0;
    const progress = action ? THREE.MathUtils.clamp((time - actionStarted) / actionDuration, 0, 1) : 0;
    const weight = action ? Math.sin(progress * Math.PI) : 0;

    if (action === 'scratch') {
      rig.rightArm.rotation.x -= 1.95 * weight;
      rig.rightArm.rotation.z -= 0.08 * weight;
      rig.headPivot.rotation.z -= 0.045 * weight;
    } else if (action === 'yawn') {
      rig.rightArm.rotation.x -= 1.8 * weight;
    } else if (action === 'pen') {
      rig.rightArm.rotation.x -= (0.08 + Math.sin(time * 9 + student.phase) * 0.1) * weight;
      rig.rightArm.rotation.z -= 0.06 * weight;
      student.pencil.rotation.z = Math.sin(time * 9 + student.phase) * 0.12;
    } else if (action === 'look') {
      rig.headPivot.rotation.y += Math.sin((progress * 2 - 1) * Math.PI / 2) * 0.22 * weight;
    } else if (action === 'stretch') {
      rig.leftArm.rotation.x -= 1.15 * weight;
      rig.leftArm.rotation.z += 0.12 * weight;
      rig.rightArm.rotation.x -= 1.15 * weight;
      rig.rightArm.rotation.z -= 0.12 * weight;
    }
  }

  function updateEntry(student, dt, time) {
    const target = student.path[student.waypoint];
    if (!target) {
      student.state = 'seated';
      student.rig.root.position.set(student.seat.x, CHAIR_HEIGHT - 2.85 * STUDENT_SCALE, student.seat.z);
      student.nextChatAt = time + 4 + student.random() * 11;
      entryInProgress = false;
      return;
    }

    const root = student.rig.root;
    const dx = target.x - root.position.x;
    const dz = target.z - root.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.055) {
      student.waypoint += 1;
      return;
    }
    const step = Math.min(distance, ENTRY_SPEED * dt);
    const yaw = Math.atan2(-dx, -dz);
    root.position.x += (dx / distance) * step;
    root.position.z += (dz / distance) * step;
    if (root.position.z < 6) doorTargetAngle = DOOR_REST_ANGLE;
    student.rig.applyPose({ dt, t: time + student.phase, yaw, speed: ENTRY_SPEED, anim: 'walk' });
  }

  function update(dt, time) {
    if (door) {
      const delta = doorTargetAngle - door.rotation.y;
      door.rotation.y += THREE.MathUtils.clamp(delta, -DOOR_SWING_SPEED * dt, DOOR_SWING_SPEED * dt);
    }
    for (const student of students) {
      if (student.remote) {
        const target = student.remoteTarget;
        if (target) {
          student.rig.root.position.x += (target.x - student.rig.root.position.x) * Math.min(1, dt * 12);
          student.rig.root.position.z += (target.z - student.rig.root.position.z) * Math.min(1, dt * 12);
          const targetY = student.state === 'seated' ? CHAIR_HEIGHT - 2.85 * STUDENT_SCALE : 0;
          student.rig.root.position.y += (targetY - student.rig.root.position.y) * Math.min(1, dt * 12);
          student.remoteYaw ??= target.yaw || 0;
          student.remoteYaw += (THREE.MathUtils.euclideanModulo((target.yaw || 0) - student.remoteYaw + Math.PI, Math.PI * 2) - Math.PI) * Math.min(1, dt * 12);
        }
        student.rig.applyPose({ dt, t: time + student.phase, yaw: student.remoteYaw || 0, speed: student.state === 'entering' ? 1 : 0, anim: student.state === 'entering' ? 'walk' : 'sit' });
        student.pencil.visible = student.action === 'pen';
        if (student.chatMessage && student.renderedChatMessage !== student.chatMessage) {
          student.chatBubble?.setMessage(student.chatMessage);
          student.renderedChatMessage = student.chatMessage;
        } else if (!student.chatMessage && student.renderedChatMessage) {
          student.chatBubble?.hide(); student.renderedChatMessage = null;
        }
        const actionWeight = student.action ? 0.55 : 0;
        student.rig.headPivot.rotation.y = 0;
        student.rig.headPivot.rotation.z = 0;
        if (student.action === 'scratch') { student.rig.rightArm.rotation.x -= 1.2 * actionWeight; student.rig.headPivot.rotation.z = -0.04 * actionWeight; }
        else if (student.action === 'yawn') student.rig.rightArm.rotation.x -= 1.1 * actionWeight;
        else if (student.action === 'pen') student.rig.rightArm.rotation.x -= 0.2 * actionWeight;
        else if (student.action === 'look') student.rig.headPivot.rotation.y = 0.2;
        else if (student.action === 'stretch') { student.rig.leftArm.rotation.x -= 0.7 * actionWeight; student.rig.rightArm.rotation.x -= 0.7 * actionWeight; }
      } else if (student.state === 'entering') updateEntry(student, dt, time);
      else updateIdle(student, dt, time);
    }
  }

  function getNetworkState() {
    return { door: door?.rotation.y ?? DOOR_REST_ANGLE, students: students.map((student, index) => ({
      index, name: student.name, appearance: student.appearance, seat: { x: student.seat.x, z: student.seat.z },
      // applyPose stores the rendered heading with a PI offset; send its input heading instead.
      position: { x: student.rig.root.position.x, z: student.rig.root.position.z }, yaw: THREE.MathUtils.euclideanModulo(student.rig.root.rotation.y, Math.PI * 2) - Math.PI,
      state: student.state, action: student.action, chatMessage: student.chatMessage || null,
    })) };
  }
  function applyNetworkState(state) {
    if (!state) return;
    if (door && Number.isFinite(state.door)) door.rotation.y = state.door;
    const incoming = state.students || [];
    for (let i = 0; i < incoming.length; i++) {
      const data = incoming[i];
      let student = students.find((candidate) => candidate.remote && candidate.name === data.name);
      if (!student) { addStudent(data); student = students.find((candidate) => candidate.remote && candidate.name === data.name); }
      if (!student) continue;
      student.remoteTarget = { ...data.position, yaw: data.yaw };
      student.state = data.state; student.action = data.action; student.chatMessage = data.chatMessage;
    }
  }

  return { addStudent, getStatus, getNetworkState, applyNetworkState, isSeatOccupied: (seat) => occupiedSeats.has(seats.find((candidate) => sameSeat(candidate, seat))), setSeatOccupied, update };
}
