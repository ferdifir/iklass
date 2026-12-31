import * as THREE from 'three';
import { buildCharacterAvatarRig } from '../characters/vendor/character_system.js';
import { CLASSROOM_AVATAR_SCALE, SEATED_AVATAR_ROOT_Y, studentSeats } from '../classroom/furniture_collision.js';
import { POSES, PROPS } from './naskah.js';

const vec = array => new THREE.Vector3(...array);
const fraction = (time, start, duration) => duration ? THREE.MathUtils.clamp((time - start) / duration, 0, 1) : 1;
const defaultShot = { shot: 'wide', detik: 0 };
const facing = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);
const scale = CLASSROOM_AVATAR_SCALE;

export function classroomMarks(rear, platform) {
  const marks = {
    pintu: [-0.45, 0, rear - 0.9],
    'lorong-belakang': [0, 0, rear - 1.2],
    'lorong-depan': [0, 0, -3],
    'depan-kelas': [0, platform, -4.5],
    'depan-meja-guru': [4.65, 0, -3.85],
    'kursi-guru': [4.9, platform, -5.75],
    'meja-guru': [4.65, 0.995 + platform, -4.45],
    'papan-tulis': [0, 2.1, -6.5],
  };
  studentSeats.forEach(({x, z}, index) => {
    const number = index + 1;
    marks[`kursi-${number}`] = [x, 0, z];
    marks[`meja-${number}`] = [x, 0.903, z - 0.78];
    const side = index % 4 === 3 ? 1 : -1;
    marks[`lantai-${number}`] = [x + side * 0.47, 0.015, z + 0.48];
  });
  return marks;
}

function buildProp({ jenis: kind, warna, skala }) {
  const [width, height, depth, color] = PROPS[kind];
  const group = new THREE.Group();
  const box = (dimensions, position, color) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(...position);
    group.add(mesh);
  };
  box([width, height, depth], [0, height / 2, 0], warna || color);
  if (kind === 'lembar-soal' || kind === 'buku') {
    box([width * 0.9, 0.007, depth * 0.9], [0, height, 0], '#fcf4db');
    for (const z of [-0.06, -0.02, 0.02, 0.06]) {
      box([width * 0.69, 0.001, 0.008], [0, height + 0.004, z], '#737987');
    }
  }
  if (kind === 'tas') box([width * 0.76, height * 0.46, 0.05], [0, height * 0.38, depth * 0.55], '#65768d');
  if (kind === 'botol') box([0.04, 0.032, 0.04], [0, height + 0.016, 0], '#eeeeee');
  if (kind === 'laptop') box([width, 0.19, 0.025], [0, 0.11, -depth * 0.45], '#242f3a');
  group.scale.setScalar(skala ?? 1);
  group.userData.studioProp = true;
  return group;
}

export function createPlayback({ script, scene, camera, entryDoor, curtains, floorHeightAt, rear, subtitle }) {
  const actors = new Map();
  const props = new Map();
  const group = new THREE.Group();
  scene.add(group);
  for (const [name, setup] of Object.entries(script.pemeran)) {
    const rig = buildCharacterAvatarRig({ topColor: '#5079aa', ...setup.tampilan, name }, { scale });
    actors.set(name, { rig, setup });
    group.add(rig.root);
  }
  for (const [name, setup] of Object.entries(script.properti)) {
    const prop = buildProp(setup);
    props.set(name, { prop, setup });
    group.add(prop);
  }

  const point = name => vec(script.points[name]);
  const target = name => actors.get(name)?.rig.root.position || point(name);
  let cursor;
  let shot;
  let previousShot;
  let door;
  let dialogue;
  let time;

  function reset() {
    cursor = 0;
    time = 0;
    shot = defaultShot;
    previousShot = defaultShot;
    dialogue = null;
    door = { from: 0.12, to: 0.12, detik: 0 };
    curtains.applyNetworkState([true, true, true, true]);
    curtains.update(1);
    for (const actor of actors.values()) {
      const { setup, rig } = actor;
      actor.base = point(setup.di);
      actor.pose = setup.pose || 'berdiri';
      actor.yaw = setup.di === 'kursi-guru' ? Math.PI : 0;
      actor.route = null;
      actor.gesture = null;
      actor.expression = 'netral';
      actor.look = null;
      rig.setExpression(null);
    }
    for (const item of props.values()) {
      group.add(item.prop);
      item.prop.rotation.set(0, 0, 0);
      item.prop.position.copy(point(item.setup.di));
      item.prop.visible = true;
      item.motion = null;
    }
  }

  function apply(cue) {
    const actor = actors.get(cue.siapa);
    const item = props.get(cue.benda);
    switch (cue.aksi) {
      case 'jalan':
      case 'lari': {
        const start = actor.rig.root.position.clone();
        const route = [start, ...cue.lewat.map(point)];
        const segments = route.slice(1).map((end, index) => {
          const from = route[index];
          return { from, end, length: Math.hypot(end.x - from.x, end.z - from.z) };
        }).filter(segment => segment.length > 0);
        actor.pose = 'berdiri';
        actor.route = { ...cue, segments, total: segments.reduce((sum, segment) => sum + segment.length, 0) };
        actor.base = route.at(-1);
        break;
      }
      case 'pose':
        actor.base = cue.di ? point(cue.di) : actor.rig.root.position.clone();
        if (!cue.di) actor.base.y = floorHeightAt(actor.base.x, actor.base.z);
        actor.route = null;
        actor.pose = cue.jenis;
        if (cue.di === 'kursi-guru') actor.yaw = Math.PI;
        else if (cue.di?.startsWith('kursi-')) actor.yaw = 0;
        break;
      case 'hadap': actor.yaw = facing(actor.rig.root.position, target(cue.ke)); break;
      case 'tengok': actor.look = cue.ke; break;
      case 'ekspresi': actor.expression = cue.jenis; break;
      case 'gestur': actor.gesture = cue; break;
      case 'pegang':
      case 'letak': {
        const from = item.prop.getWorldPosition(new THREE.Vector3());
        group.attach(item.prop);
        item.motion = { ...cue, from, hand: cue.aksi === 'pegang' ? actor.rig.rightArm : null };
        break;
      }
      case 'tampil': item.prop.visible = cue.aktif; break;
      case 'pintu': door = { ...cue, from: entryDoor.rotation.y, to: cue.buka ? -1.28 : 0.12 }; break;
      case 'gorden': curtains.setOpen(cue.nomor - 1, cue.buka); break;
      case 'kamera': previousShot = shot; shot = cue; break;
      case 'dialog': dialogue = cue; break;
    }
  }

  function cameraFrame(cue) {
    if (cue.shot === 'wide') return { position: vec([0, 3.1, rear - 0.65]), look: vec([0, 1.25, -2]), fov: cue.fov ?? 68 };
    if (cue.shot === 'bebas') {
      const look = Array.isArray(cue.ke) ? vec(cue.ke) : target(cue.ke).clone();
      if (actors.has(cue.ke)) look.y += 0.95;
      return { position: vec(cue.posisi), look, fov: cue.fov ?? 58 };
    }
    const actor = actors.get(cue.ke);
    const look = actor.rig.headPivot.getWorldPosition(new THREE.Vector3());
    look.y += 0.17;
    const close = cue.shot === 'close-up';
    const distance = close ? 0.98 : cue.shot === 'ikuti' ? 2.7 : 1.45;
    const offset = close ? actor.rig.headPivot.rotation.y + 0.16 : 0.42;
    const angle = actor.rig.root.rotation.y + (cue.shot === 'ikuti' ? Math.PI : offset);
    if (!close) look.y -= 0.13;
    const position = look.clone().add(vec([Math.sin(angle) * distance, close ? 0.06 : 0.23, Math.cos(angle) * distance]));
    return { position, look, fov: cue.fov ?? (close ? 48 : 56) };
  }

  function renderState(at, dt) {
    const speaking = dialogue && at < dialogue.detik + dialogue.durasi ? dialogue : null;
    for (const [name, actor] of actors) {
      const { rig, route, gesture } = actor;
      rig.root.position.copy(actor.base);
      let anim = POSES[actor.pose];
      const routeProgress = route ? fraction(at, route.detik, route.durasi) : 1;
      if (route?.segments.length && routeProgress < 1) {
        let distance = routeProgress * route.total;
        for (const segment of route.segments) {
          if (distance <= segment.length) {
            rig.root.position.lerpVectors(segment.from, segment.end, distance / segment.length);
            rig.root.position.y = floorHeightAt(rig.root.position.x, rig.root.position.z);
            actor.yaw = facing(segment.from, segment.end);
            break;
          }
          distance -= segment.length;
        }
        anim = route.aksi === 'lari' ? 'run' : 'walk';
      } else if (route?.segments.length) {
        const last = route.segments.at(-1);
        actor.yaw = facing(last.from, last.end);
        rig.root.position.y = floorHeightAt(actor.base.x, actor.base.z);
        actor.base.y = rig.root.position.y;
        actor.route = null;
      }
      if (anim === 'sit') rig.root.position.y += SEATED_AVATAR_ROOT_Y;
      const go = gesture ? fraction(at, gesture.detik, gesture.durasi) : 1;
      const arc = Math.sin(Math.PI * go);
      const kind = go < 1 ? gesture.jenis : null;
      const jumpY = kind === 'lompat' && anim !== 'sit' ? 0.45 * arc : 0;
      rig.root.position.y += jumpY;
      rig.applyPose({ anim, dt, t: at, yaw: actor.yaw, jumpY, waveTimer: kind === 'lambaikan' ? 1 : 0 });
      if (actor.look) {
        const angle = facing(rig.root.position, target(actor.look)) - actor.yaw;
        rig.headPivot.rotation.y = THREE.MathUtils.clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -1, 1);
      } else rig.headPivot.rotation.y = 0;
      if (kind === 'angguk') rig.headPivot.rotation.x += Math.sin(go * Math.PI * 4) * 0.28 * arc;
      if (kind === 'geleng') rig.headPivot.rotation.y += Math.sin(go * Math.PI * 4) * 0.52 * arc;
      if (kind === 'raih' || kind === 'tunjuk' || kind === 'angkat-tangan') {
        rig.rightArm.rotation.x = -(kind === 'angkat-tangan' ? 2.45 : 1.38) * arc;
      } else if (rig.rightArm.children.some(child => child.userData.studioProp)) rig.rightArm.rotation.x = -0.76;
      const talk = speaking?.siapa === name && Math.floor(at * 8) % 2 === 0;
      const expression = talk ? 'bicara' : actor.expression;
      rig.setExpression(expression === 'netral' ? null : expression);
    }
    for (const { prop, motion } of props.values()) {
      if (!motion) continue;
      const progress = fraction(at, motion.detik, motion.durasi);
      const grip = vec([0, -5.1 * scale, 0.1]);
      if (motion.hand && progress >= 1) {
        if (prop.parent !== motion.hand) {
          motion.hand.add(prop);
          prop.position.copy(grip);
          prop.rotation.set(0, 0, 0);
        }
      } else {
        const destination = motion.hand ? motion.hand.localToWorld(grip) : point(motion.di);
        prop.position.lerpVectors(motion.from, destination, progress);
        prop.rotation.set(0, 0, 0);
      }
    }
    const progress = fraction(at, door.detik, door.durasi);
    entryDoor.rotation.y = THREE.MathUtils.lerp(door.from, door.to, progress);
    curtains.update(dt);
    subtitle.textContent = speaking ? `${speaking.siapa}: ${speaking.teks}` : '';
    subtitle.hidden = !speaking;
    const frame = cameraFrame(shot);
    const blend = fraction(at, shot.detik, shot.durasi);
    if (blend < 1) {
      const previous = cameraFrame(previousShot);
      const smooth = blend * blend * (3 - 2 * blend);
      frame.position.lerp(previous.position, 1 - smooth);
      frame.look.lerp(previous.look, 1 - smooth);
      frame.fov = THREE.MathUtils.lerp(previous.fov, frame.fov, smooth);
    }
    camera.position.copy(frame.position);
    camera.lookAt(frame.look);
    camera.fov = frame.fov;
    camera.updateProjectionMatrix();
  }

  function advance(to) {
    while (cursor < script.abaAba.length && script.abaAba[cursor].detik <= to) {
      const cue = script.abaAba[cursor++];
      renderState(cue.detik, cue.detik - time);
      time = cue.detik;
      apply(cue);
    }
    renderState(to, to - time);
    time = to;
  }

  function seek(to) {
    if (to < time) reset();
    while (time + 1 / 30 < to) advance(time + 1 / 30);
    advance(to);
  }

  reset();
  seek(0);
  return {
    seek,
    rewind() { reset(); seek(0); },
    dispose() {
      for (const { rig } of actors.values()) rig.dispose();
      for (const { prop } of props.values()) prop.traverse(object => {
        if (object.isMesh) {
          object.geometry.dispose();
          object.material.dispose();
        }
      });
      group.removeFromParent();
    },
  };
}
