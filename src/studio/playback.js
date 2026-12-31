import * as THREE from 'three';
import { buildCharacterAvatarRig } from '../characters/vendor/character_system.js';
import { CLASSROOM_AVATAR_SCALE, SEATED_AVATAR_ROOT_Y, studentSeats } from '../classroom/furniture_collision.js';
import { POSES, PROPS } from './naskah.js';
import { makeProductionProp, capturePortrait, rad } from './production-props.js';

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
    marks[`sisi-meja-${number}`] = [x - Math.sign(x) * 1.05, 0, z - 0.78];
    const side = index % 4 === 3 ? 1 : -1;
    marks[`lantai-${number}`] = [x + side * 0.47, 0.015, z + 0.48];
  });
  return marks;
}

function buildProp(setup, version=2) {
  const {jenis: kind, warna, skala}=setup;
  const produced=version===1&&kind==='buku'?null:makeProductionProp(setup); if(produced)return produced;
  const [width, height, depth, color] = PROPS[kind];
  const group = new THREE.Group();
  const box = (dimensions, position, color, parent = group) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(...position);
    parent.add(mesh);
  };
  box([width, height, depth], [0, height / 2, 0], warna || color);
  if (kind === 'lembar-soal' || kind === 'tumpukan-soal' || kind === 'buku') {
    box([width * 0.9, 0.007, depth * 0.9], [0, height, 0], '#fcf4db');
    for (const z of [-0.06, -0.02, 0.02, 0.06]) {
      box([width * 0.69, 0.001, 0.008], [0, height + 0.004, z], '#737987');
    }
  }
  if (kind === 'buku') {
    const cover = new THREE.Group();
    cover.position.set(-width / 2, height + 0.012, 0);
    box([width, 0.014, depth], [width / 2, 0, 0], warna || color, cover);
    box([width * 0.92, 0.002, depth * 0.92], [width / 2, -0.008, 0], '#fcf4db', cover);
    group.add(cover);
    group.userData.cover = cover;
  }
  if (kind === 'tas') box([width * 0.76, height * 0.46, 0.05], [0, height * 0.38, depth * 0.55], '#65768d');
  if (kind === 'botol') box([0.04, 0.032, 0.04], [0, height + 0.016, 0], '#eeeeee');
  if (kind === 'laptop') box([width, 0.19, 0.025], [0, 0.11, -depth * 0.45], '#242f3a');
  group.scale.setScalar(skala ?? 1);
  group.userData.studioProp = true;
  return group;
}

function createWritingSurface(prop, kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  const [width, height, depth] = PROPS[kind];
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 0.87, depth * 0.82),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = height + 0.006;
  prop.add(mesh);
  return {canvas,ctx:context,texture,clear(){context.clearRect(0,0,canvas.width,canvas.height);},update(){texture.needsUpdate=true;},
    draw(text) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#152f65';
      context.font = 'bold 39px sans-serif';
      const characters = Array.from(text);
      for (let start = 0; start < characters.length; start += 20) {
        context.fillText(characters.slice(start, start + 20).join(''), 18, 86 + start * 3.7, 476);
      }
      texture.needsUpdate = true;
    },
  };
}

export function createPlayback({ script, scene, camera, renderer, productionScene, entryDoor, curtains, floorHeightAt, rear, subtitle }) {
  const actors = new Map();
  const props = new Map();
  const copies = new Map();
  const group = new THREE.Group();
  group.name='studio-playback';scene.add(group);
  for (const [name, setup] of Object.entries(script.pemeran)) {
    const rig = buildCharacterAvatarRig({ topColor: '#5079aa', ...setup.tampilan, name }, { scale });
    rig.root.name='studio-actor:'+name;
    actors.set(name, { rig, setup });
    group.add(rig.root);
  }
  for (const [name, setup] of Object.entries(script.properti)) {
    const prop = buildProp(setup,script.versi);
    prop.name='studio-prop:'+name;
    props.set(name, { prop, setup });
    group.add(prop);
  }

  const point = name => vec(script.points[name]);
  const target = name => actors.get(name)?.rig.root.position || props.get(name)?.prop.getWorldPosition(new THREE.Vector3()) || point(name);
  let cursor;
  let shot;
  let transitionFrom;
  let renderedFrame;
  let door;
  let dialogue;
  let time;
  let boardCue, boardText, lightState, clockState, effects;
  const wind = new Map(), photoCache = new Map(), textureCache = new Map();
  let disposed=false;
  const rotation=values=>new THREE.Euler(...(values??[0,0,0]).map(rad));
  function surfaceImage(item,image){const surface=item.prop.userData.surface||item.surface; if(!surface?.ctx)return;surface.clear();surface.ctx.drawImage(image,0,0,surface.canvas.width,surface.canvas.height);surface.update();}
  function boardRender(text, color, size){if(boardText!==text){productionScene.writeBoard(text,color,size);boardText=text;}}


  function reset() {
    cursor = 0;
    renderedFrame=null;
    productionScene.reset();
    boardCue=null;boardText='';lightState={from:1,to:1,detik:0,durasi:0};clockState={jam:7,menit:15,detik:0,berjalan:false};effects={getar:0,blur:0};wind.clear();
    // Detach every held object before rebuilding appearances; the rig disposes meshes on rebuild.
    for(const item of props.values())group.attach(item.prop);

    time = 0;
    shot = defaultShot;
    transitionFrom = null;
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
      rig.setAppearance({ topColor: '#5079aa', ...setup.tampilan, name: rig.getAppearance().name });
      rig.resetMotion?.();
      rig.setExpression(null);
    }
    for (const item of copies.values()) {
      item.prop.visible = false;
      item.motion = null;
    }
    for (const item of props.values()) {
      group.add(item.prop);
      item.prop.rotation.copy(rotation(item.setup.rotasi));
      item.prop.position.copy(point(item.setup.di));
      item.prop.visible = item.setup.aktif ?? true;
      item.motion = null;
      item.move=null; item.fold=null; item.page=null; item.register=null; item.regMark=null; item.imageCue=null;
      item.prop.userData.fold?.(item.setup.terlipat?1:0); item.foldValue=item.setup.terlipat?1:0;
      item.prop.userData.count?.(item.setup.jumlah??21);
      const surface=item.prop.userData.surface;if(surface){surface.clear();surface.update();}
      if(item.prop.userData.page)item.prop.userData.page.visible=false;
      item.book = null;
      item.writing = null;
      item.visibleText = '';
      item.surface?.draw('');
      if (item.prop.userData.cover) item.prop.userData.cover.rotation.z = 0;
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
      case 'buka-buku':
      case 'tutup-buku':
        item.book = { ...cue, from: item.prop.userData.cover.rotation.z, to: cue.aksi === 'buka-buku' ? Math.PI : 0 };
        break;
      case 'tulis':
        if(!item.prop.userData.write)item.surface ??= createWritingSurface(item.prop, item.setup.jenis);
        item.writing = cue;
        actor.gesture = { ...cue, jenis: 'tulis' };
        break;
      case 'serahkan':
      case 'pegang':
      case 'letak': {
        const from = item.prop.getWorldPosition(new THREE.Vector3());
        item.move=null;
        group.attach(item.prop);
        const receiver = cue.aksi === 'serahkan' ? actors.get(cue.ke) : actor;
        const hand = cue.tangan === 'kiri' ? receiver?.rig.leftArm : receiver?.rig.rightArm;
        if (cue.aksi === 'serahkan') {
          actor.gesture = { ...cue, jenis: 'raih' };
          receiver.gesture = { ...cue, jenis: 'terima', tangan: cue.tangan };
        }
        item.motion = { ...cue, from, hand };
        break;
      }
      case 'salin-ke-meja': {
        if (!copies.has(cue)) {
          const setup = item.setup.jenis === 'tumpukan-soal' ? { ...item.setup, jenis: 'lembar-soal' } : item.setup;
          const copy = buildProp(setup,script.versi);
          group.add(copy);
          copies.set(cue, { prop: copy });
        }
        const copy = copies.get(cue);
        copy.prop.visible = true;
        copy.motion = { ...cue, from: item.prop.getWorldPosition(new THREE.Vector3()) };
        break;
      }
      case 'tampil': item.prop.visible = cue.aktif; break;
      case 'pintu': door = { ...cue, from: entryDoor.rotation.y, to: cue.buka ? -1.28 : 0.12 }; break;
      case 'gorden': curtains.setOpen(cue.nomor - 1, cue.buka); break;
      case 'kamera': transitionFrom = renderedFrame; shot = cue; break;
      case 'dialog': case 'narasi': dialogue = cue; break;
      case 'spawn': group.attach(item.prop); item.motion=null;item.move=null;item.prop.position.copy(point(cue.di??item.setup.di));item.prop.visible=true;break;
      case 'despawn': group.attach(item.prop);item.motion=null;item.move=null;item.prop.visible=false;break;
      case 'gerak-benda': {
        group.attach(item.prop);item.motion=null;
        const from=item.prop.position.clone();const to=cue.di?point(cue.di):from.clone();if(cue.offset)to.add(vec(cue.offset));
        item.move={...cue,from,to,rotFrom:item.prop.quaternion.clone(),rotTo:cue.rotasi?new THREE.Quaternion().setFromEuler(rotation(cue.rotasi)):item.prop.quaternion.clone()};break;
      }
      case 'jumlah-benda': item.prop.userData.count(cue.jumlah);break;
      case 'lipat-kursi':item.fold={...cue,from:item.foldValue,to:cue.terlipat?1:0};break;
      case 'isi-absen': item.register={names:cue.nama,attendance:new Set(cue.hadir??[]),heading:cue.judul};item.prop.userData.register(item.register.names,item.register.attendance,item.register.heading);break;
      case 'centang-absen':item.regMark=cue;actor.gesture={...cue,jenis:'tulis'};break;
      case 'balik-halaman':item.page=cue;break;
      case 'foto':{if(!photoCache.has(cue))photoCache.set(cue,capturePortrait(renderer,actor.rig.getAppearance(),cue.teks));item.imageCue=cue;surfaceImage(item,photoCache.get(cue));break;}
      case 'tekstur':{
        item.imageCue=cue;
        if(!item.prop.userData.surface&&!item.surface)item.surface=createWritingSurface(item.prop,item.setup.jenis);
        if(textureCache.has(cue))surfaceImage(item,textureCache.get(cue));else{const image=new Image();image.onload=()=>{if(disposed)return;textureCache.set(cue,image);if(item.imageCue===cue)surfaceImage(item,image);};image.src=cue.src;}
        break;
      }
      case 'tulis-papan':boardCue=cue;boardText=null;if(actor)actor.gesture={...cue,jenis:'tulis-papan'};break;
      case 'hapus-papan':boardCue=null;boardRender('');if(actor&&cue.durasi)actor.gesture={...cue,jenis:'raih'};break;
      case 'goyang':wind.set(cue.nomor,cue);break;
      case 'cahaya': {const previous=lightState.current??lightState.to;lightState={...cue,from:previous,to:cue.intensitas,current:previous,fromExposure:lightState.currentExposure??1.15,fromColor:lightState.currentColor??new THREE.Color('#ffffff')};break;}
      case 'waktu':clockState=cue;break;
      case 'ubah-tampilan':{
        // Preserve attached hand props and restore their local pose after rig rebuild.
        const attachments=[...props.values()].filter(i=>i.prop.parent===actor.rig.leftArm||i.prop.parent===actor.rig.rightArm).map(i=>({i,hand:i.prop.parent,p:i.prop.position.clone(),q:i.prop.quaternion.clone()}));for(const a of attachments)group.attach(a.i.prop);
        actor.rig.setAppearance({...actor.rig.getAppearance(),...cue.tampilan});for(const a of attachments){a.hand.add(a.i.prop);a.i.prop.position.copy(a.p);a.i.prop.quaternion.copy(a.q);}break;
      }
      case 'kamera-efek':effects={...effects,...cue};break;
      case 'audio':break; // Audio is synchronized separately by Studio transport.

    }
  }

  function cameraFrame(cue) {
    if (cue.shot === 'wide') return { position: vec([0, 3.1, rear - 0.65]), look: vec([0, 1.25, -2]), fov: cue.fov ?? 68 };
    if (cue.shot === 'bebas') {
      const look = Array.isArray(cue.ke) ? vec(cue.ke) : target(cue.ke).clone();
      if (actors.has(cue.ke)) look.y += 0.95;
      return { position: vec(cue.posisi), look, fov: cue.fov ?? 58 };
    }
    if (cue.shot === 'dua') {
      const [first, second] = cue.ke.map(name => actors.get(name).rig.headPivot.getWorldPosition(new THREE.Vector3()));
      const look = first.clone().lerp(second, 0.5);
      look.y += 0.13;
      const distance = Math.max(1.6, first.distanceTo(second) * 1.15);
      const side = second.clone().sub(first).setY(0).normalize();
      const position = look.clone().add(vec([side.z * distance, 0.28, -side.x * distance]));
      if (side.lengthSq() === 0) position.z -= distance;
      return { position, look, fov: cue.fov ?? 60 };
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
      rig.headPivot.rotation.z=actor.expression==='bingung'?.09:actor.expression==='curiga'?-.06:0;
      if (actor.expression==='takut')rig.headPivot.rotation.y+=Math.sin(at*19)*.025;
      if (kind === 'angguk') rig.headPivot.rotation.x += Math.sin(go * Math.PI * 4) * 0.28 * arc;
      if (kind === 'geleng') rig.headPivot.rotation.y += Math.sin(go * Math.PI * 4) * 0.52 * arc;
      if (rig.leftArm.children.some(child => child.userData.studioProp)) rig.leftArm.rotation.x = -0.76;
      if (kind === 'raih' || kind === 'tunjuk' || kind === 'angkat-tangan') {
        rig.rightArm.rotation.x = -(kind === 'angkat-tangan' ? 2.45 : 1.38) * arc;
      } else if (rig.rightArm.children.some(child => child.userData.studioProp)) rig.rightArm.rotation.x = -0.76;
      if (kind === 'tulis') {
        rig.headPivot.rotation.x = 0.36;
        rig.rightArm.rotation.x = -1.08;
        rig.rightArm.rotation.z = Math.sin(at * 22) * 0.13;
      }
      if(kind==='tulis-papan'){rig.rightArm.rotation.x=-1.85+Math.sin(at*9)*.14;rig.rightArm.rotation.z=-.15+Math.sin(at*3)*.25;rig.headPivot.rotation.x=-.18;}
      if (kind === 'baca') rig.headPivot.rotation.x = 0.38 * arc;
      if (kind === 'minum') {
        rig.rightArm.rotation.x = -1.7 * arc;
        rig.rightArm.rotation.z = 0.42 * arc;
      }
      if (kind === 'tepuk-tangan') {
        const clap = (0.4 + 0.35 * Math.sin(at * 21) ** 2) * arc;
        rig.leftArm.rotation.set(-1.15 * arc, 0, -clap);
        rig.rightArm.rotation.set(-1.15 * arc, 0, clap);
      }
      if (kind === 'terima') {
        const arm = gesture.tangan === 'kiri' ? rig.leftArm : rig.rightArm;
        arm.rotation.x = -0.76 - 0.45 * arc;
      }
      const talk = speaking?.siapa === name && Math.floor(at * 8) % 2 === 0;
      const expression = talk ? 'bicara' : actor.expression;
      rig.setExpression(expression === 'netral' ? null : expression);
    }
    for (const { prop, motion } of [...props.values(), ...copies.values()]) {
      if (!motion) continue;
      const progress = fraction(at, motion.detik, motion.durasi);
      const grip = vec([0, -5.1 * scale, 0.1]);
      if (motion.hand && progress >= 1) {
        if (prop.parent !== motion.hand) {
          motion.hand.add(prop);
          prop.position.copy(grip);
          prop.rotation.set(0, 0, 0);
          if(prop.userData.cover)prop.rotation.x=-.28;
          if(prop.userData.fold)prop.rotation.z=Math.PI*.12;
        }
      } else {
        const destination = motion.hand ? motion.hand.localToWorld(grip) : point(motion.di);
        prop.position.lerpVectors(motion.from, destination, progress);
        prop.rotation.set(0, 0, 0);
        if (!motion.hand && progress>=1) {const entry=[...props.values()].find(i=>i.prop===prop);if(entry){prop.rotation.copy(rotation(entry.setup.rotasi));entry.motion=null;}}
      }
    }
    for (const item of props.values()) {
      if(item.move){const m=item.move,p=fraction(at,m.detik,m.durasi);item.prop.position.lerpVectors(m.from,m.to,p);item.prop.quaternion.slerpQuaternions(m.rotFrom,m.rotTo,p);if(p>=1)item.move=null;}
      if(item.fold){const m=item.fold,p=fraction(at,m.detik,m.durasi);item.foldValue=THREE.MathUtils.lerp(m.from,m.to,p);item.prop.userData.fold(item.foldValue);if(p>=1)item.fold=null;}
      if(item.page){const c=item.page,p=fraction(at,c.detik,c.durasi),cycle=c.interval??c.durasi;const phase=THREE.MathUtils.clamp(((at-c.detik)%cycle)/(cycle*.82),0,1);const page=item.prop.userData.page;page.visible=p<1;page.rotation.z=Math.PI*phase;}
      if(item.regMark&&item.register&&at>=item.regMark.detik+item.regMark.durasi*.65){const c=item.regMark;c.hadir?item.register.attendance.add(c.nama):item.register.attendance.delete(c.nama);item.prop.userData.register(item.register.names,item.register.attendance,item.register.heading);item.regMark=null;}
      if (item.book) {
        const { from, to, detik, durasi } = item.book;
        item.prop.userData.cover.rotation.z = THREE.MathUtils.lerp(from, to, fraction(at, detik, durasi));
      }
      if (item.writing) {
        const { teks, detik, durasi } = item.writing;
        const letters = Array.from(teks);
        const text = letters.slice(0, Math.floor(letters.length * fraction(at, detik, durasi))).join('');
        if (text !== item.visibleText) {
          if(item.prop.userData.write)item.prop.userData.write(text);else item.surface.draw(text);
          item.visibleText = text;
        }
      }
    }
    const progress = fraction(at, door.detik, door.durasi);
    entryDoor.rotation.y = THREE.MathUtils.lerp(door.from, door.to, progress);
    curtains.update(dt);
    for(const [index,c] of wind){const p=fraction(at,c.detik,c.durasi);curtains.studioWind(index-1,p>=1?0:c.intensitas*Math.min(1,(1-p)*5,p*8),at,c.warna);}
    if(boardCue){const c=boardCue;boardRender(Array.from(c.teks).slice(0,Math.ceil(Array.from(c.teks).length*fraction(at,c.detik,c.durasi))).join(''),c.warna,c.ukuran);}
    const lp=fraction(at,lightState.detik,lightState.durasi);lightState.current=THREE.MathUtils.lerp(lightState.from,lightState.to,lp);lightState.currentExposure=THREE.MathUtils.lerp(lightState.fromExposure??1.15,lightState.exposure??1.15,lp);lightState.currentColor=(lightState.fromColor??new THREE.Color('#ffffff')).clone().lerp(new THREE.Color(lightState.warna??'#ffffff'),lp);productionScene.lighting(lightState.current,lightState.warna?lightState.currentColor:null,lightState.currentExposure);
    const total=clockState.jam*3600+clockState.menit*60+(clockState.berjalan?Math.max(0,at-clockState.detik):0);productionScene.setTime(Math.floor(total/3600)%24,Math.floor(total/60)%60,total%60);
    subtitle.textContent = speaking ? (speaking.aksi==='narasi'?speaking.teks:`${speaking.siapa}: ${speaking.teks}`) : '';
    subtitle.hidden = !speaking;
    const frame = cameraFrame(shot);
    if (shot.offset) frame.position.add(vec(shot.offset));
    const blend = fraction(at, shot.detik, shot.durasi);
    if (transitionFrom && blend < 1) {
      const previous = transitionFrom;
      const smooth = blend * blend * (3 - 2 * blend);
      frame.position.lerp(previous.position, 1 - smooth);
      frame.look.lerp(previous.look, 1 - smooth);
      frame.fov = THREE.MathUtils.lerp(previous.fov, frame.fov, smooth);
    }
    renderedFrame = frame;
    camera.position.copy(frame.position);
    if(effects.getar){const p=effects.durasi?Math.max(0,1-fraction(at,effects.detik,effects.durasi)):1;camera.position.add(vec([Math.sin(at*52)*effects.getar*p,Math.sin(at*39+1)*effects.getar*p*.65,Math.cos(at*43)*effects.getar*p*.25]));}
    if(effects.blur){const focus=effects.fokus;let distance=typeof focus==='number'?focus:focus?camera.position.distanceTo(Array.isArray(focus)?vec(focus):actors.get(focus)?.rig.headPivot.getWorldPosition(new THREE.Vector3())??target(focus)):camera.position.distanceTo(frame.look);productionScene.setFocus({distance,blur:effects.blur});}else productionScene.setFocus(null);
    camera.lookAt(frame.look);
    camera.fov = frame.fov;
    camera.updateProjectionMatrix();
  }

  function advance(to) {
    while (cursor < script.cues.length && script.cues[cursor].detik <= to) {
      const cue = script.cues[cursor++];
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
      disposed=true;
      for (const {prop} of props.values()) group.attach(prop);
      for (const { rig } of actors.values()) rig.dispose();
      for (const { prop } of [...props.values(), ...copies.values()]) prop.traverse(object => {
        if (object.isMesh) {
          object.geometry.dispose();
          object.material.map?.dispose();
          object.material.dispose();
        }
      });
      group.removeFromParent();
    },
  };
}
