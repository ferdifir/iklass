import * as THREE from 'three';
import { buildCharacterAvatarRig } from '../characters/vendor/character_system.js';
import { CLASSROOM_AVATAR_SCALE } from '../classroom/furniture_collision.js';

export const rad = degrees => THREE.MathUtils.degToRad(degrees);
export function box(parent, size, at, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial({ color }));
  mesh.position.set(...at); parent.add(mesh); return mesh;
}
function tube(parent, from, to, color, radius = .022) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), delta = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 8), new THREE.MeshLambertMaterial({ color }));
  mesh.position.copy(a).lerp(b,.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()); parent.add(mesh); return mesh;
}
function chair(color, folded = false) {
  const root = new THREE.Group(), frame = '#53636a';
  const seat = new THREE.Group(), legs = new THREE.Group(); root.add(seat,legs);
  box(seat,[.52,.065,.48],[0,.47,0],color);
  box(root,[.52,.36,.07],[0,.79,.23],color);
  for (const x of [-.21,.21]) {
    tube(root,[x,.03,-.25],[x,.96,.24],frame);
    tube(legs,[x,.03,.25],[x,.48,-.20],frame);
  }
  tube(root,[-.21,.96,.24],[.21,.96,.24],frame);
  tube(legs,[-.21,.08,.25],[.21,.08,.25],frame);
  seat.position.set(0,.47,.24); seat.children[0].position.set(0,0,-.24);
  legs.position.set(0,.47,.00); for(const child of legs.children) child.position.y -= .47;
  root.userData.fold = value => { seat.rotation.x = -value * Math.PI/2; legs.rotation.x = value * .72; };
  root.userData.fold(folded ? 1 : 0); return root;
}
function paperSurface(parent, width, depth, at, color = '#fff8e4', size=[1024,1024]) {
  const canvas = document.createElement('canvas'); [canvas.width,canvas.height] = size;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map:texture, side:THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,depth),material);
  mesh.rotation.x=-Math.PI/2; mesh.position.set(...at); parent.add(mesh);
  function clear() { ctx.fillStyle=color; ctx.fillRect(0,0,canvas.width,canvas.height); }
  clear(); texture.needsUpdate=true;
  return { canvas,ctx,texture,mesh, clear, update:()=>{texture.needsUpdate=true;} };
}
function drawRegister(surface, names, attendance, heading) {
  const {ctx,canvas} = surface; const w=canvas.width,h=canvas.height;
  surface.clear(); ctx.fillStyle='#284263';ctx.font='bold 38px sans-serif';ctx.fillText(heading||'DAFTAR HADIR',32,55,w-64);
  ctx.font='26px sans-serif';ctx.fillText('11 IPS 2',32,95);
  ctx.strokeStyle='#a7a89f'; ctx.lineWidth=2;
  // Two columns on the right page leave a larger final row for a photo.
  const rows=names.slice(0,21), y0=126, line=38;
  ctx.font='24px sans-serif';ctx.fillStyle='#30415a';ctx.fillText('No.  Nama',30,y0);ctx.fillText('Hadir',w-185,y0);
  for(let i=0;i<rows.length;i++) {
    const y=y0+line*(i+1);
    if(i===20){ctx.fillStyle='#e7dec8';ctx.fillRect(16,y-30,w-32,line+4);}
    ctx.fillStyle='#243247';ctx.font=(i===20?'bold ':'')+'28px sans-serif';ctx.fillText(`${i+1}.  ${rows[i]}`,32,y,w-220);
    ctx.strokeStyle='#b4b4aa';ctx.beginPath();ctx.moveTo(20,y+10);ctx.lineTo(w-20,y+10);ctx.stroke();
    if(attendance.has(rows[i])){ctx.strokeStyle='#b3262c';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(w-125,y-15);ctx.lineTo(w-110,y+1);ctx.lineTo(w-82,y-27);ctx.stroke();ctx.lineWidth=2;}
  }
  surface.update();
}
export function makeProductionProp(setup) {
  const kind=setup.jenis, color=setup.warna;
  let root=new THREE.Group();
  if(kind==='kursi-lipat') root=chair(color||'#426e91',setup.terlipat||false);
  else if(kind==='tumpukan-kursi') {
    const base=new THREE.Group(); root.add(base);
    box(root,[.67,.075,.75],[0,.13,0],'#53636a');
    for(const x of [-.25,.25])for(const z of [-.29,.29]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.105,.105,.06,12),new THREE.MeshLambertMaterial({color:'#293238'}));wheel.rotation.z=Math.PI/2;wheel.position.set(x,.105,z);root.add(wheel);}
    const seats=[]; for(let i=0;i<Math.min(setup.jumlah??21,30);i++){const c=chair(color||'#426e91',true);c.scale.setScalar(.92);c.position.set(0,.16+i*.022,-.27+i*.028);base.add(c);seats.push(c);}
    root.userData.count = count=>seats.forEach((c,i)=>c.visible=i<count);
  } else if(kind==='meja') {
    box(root,[1.55,.12,.85],[0,.83,0],color||'#c18a61');
    for(const x of [-.62,.62])for(const z of [-.3,.3])box(root,[.07,.78,.07],[x,.42,z],'#667a71');
  } else if(kind==='pulpen') {
    tube(root,[0,.01,-.085],[0,.01,.075],color||'#b7222b',.012);tube(root,[0,.01,.075],[0,.01,.095],'#a6aab1',.007);box(root,[.013,.012,.045],[.011,.02,-.055],color||'#b7222b');
  } else if(kind==='foto') {
    box(root,[.03,.0015,.04],[0,.001,0],'#faf7ed');
    root.userData.surface=paperSurface(root,.028,.038,[0,.002,0],'#faf7ed',[360,480]);
  } else if(kind==='buku-absen'||kind==='buku') {
    const w=kind==='buku-absen'?.34:.28,d=kind==='buku-absen'?.40:.32,h=.033,c=color||(kind==='buku-absen'?'#214d93':'#8b424c');
    box(root,[w,.012,d],[w/2,.006,0],c);
    box(root,[w,.024,d*.96],[w/2,.024,0],'#f4ead1');
    const cover=new THREE.Group(); cover.position.set(0,h+.006,0);root.add(cover);
    box(cover,[w,.012,d],[w/2,0,0],c);
    const left=paperSurface(cover,w*.94,d*.94,[w/2,-.007,0],'#f7ecce',[640,800]);left.mesh.rotation.x=Math.PI/2;
    const right=paperSurface(root,w*.94,d*.94,[w/2,h+.004,0],'#faf2df',[kind==='buku-absen'?860:640,1024]);
    for(const surface of [left,right]) {const {ctx,canvas}=surface;ctx.strokeStyle='#a8b5ba';ctx.lineWidth=2;for(let y=75;y<canvas.height;y+=46){ctx.beginPath();ctx.moveTo(20,y);ctx.lineTo(canvas.width-20,y);ctx.stroke();}surface.update();}
    const page=new THREE.Group();page.position.set(0,h+.011,0);root.add(page);
    const sheet=paperSurface(page,w*.94,d*.94,[w/2,0,0],'#f9eed8',[512,640]);
    sheet.ctx.strokeStyle='#aab9ba';for(let y=40;y<640;y+=35){sheet.ctx.beginPath();sheet.ctx.moveTo(12,y);sheet.ctx.lineTo(500,y);sheet.ctx.stroke();}sheet.update();page.visible=false;
    root.userData.cover=cover;root.userData.page=page;root.userData.surface=right;
    root.userData.write=(text)=>{right.clear();const {ctx,canvas}=right;ctx.fillStyle='#20395c';ctx.font='bold 38px sans-serif';Array.from(text.matchAll(/.{1,25}/gu)).forEach((m,i)=>ctx.fillText(m[0],20,66+i*52,canvas.width-40));right.update();};
    if(kind==='buku-absen')root.userData.register=(names,attendance,heading)=>drawRegister(right,names,attendance,heading);
  } else return null;
  root.scale.setScalar(setup.skala??1);root.userData.studioProp=true;
  return root;
}

// Render a real portrait of the selected voxel avatar, not a replacement drawing.
export function capturePortrait(renderer, appearance, message='') {
  const scene=new THREE.Scene();scene.background=new THREE.Color('#e1d6bd');
  scene.add(new THREE.HemisphereLight('#fff6ed','#77848a',2.5));const sun=new THREE.DirectionalLight('#fff3de',2);sun.position.set(3,5,4);scene.add(sun);
  const avatar=buildCharacterAvatarRig(appearance,{scale:CLASSROOM_AVATAR_SCALE});scene.add(avatar.root);avatar.applyPose({yaw:Math.PI,anim:'idle',dt:.1});
  const board=paperSurface(scene,2.35,.84,[0,1.83,-.72],'#354d48',[1024,432]);board.mesh.rotation.set(0,0,0);
  const words=String(message).split(/\s+/);const lines=[];let line='';for(const word of words){if((line+' '+word).length>23&&line){lines.push(line);line=word;}else line=(line+' '+word).trim();}if(line)lines.push(line);
  board.ctx.fillStyle='#fff9e2';board.ctx.font='bold 46px sans-serif';board.ctx.textAlign='center';lines.slice(0,5).forEach((s,i)=>board.ctx.fillText(s,512,63+i*64,980));board.update();
  // Frame the subject in the lower half, with the warning visible above the head.
  avatar.root.position.set(0,.07,.1);
  const camera=new THREE.OrthographicCamera(-.83,.83,1.1,-1.1,.01,10);camera.position.set(0,1.2,3);camera.lookAt(0,1.2,0);
  const target=new THREE.WebGLRenderTarget(360,480,{depthBuffer:true});target.texture.colorSpace=THREE.SRGBColorSpace;
  const previous=renderer.getRenderTarget(); const pixels=new Uint8Array(360*480*4);const canvas=document.createElement('canvas');canvas.width=360;canvas.height=480;const ctx=canvas.getContext('2d');
  try{renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,360,480,pixels);const img=ctx.createImageData(360,480);for(let y=0;y<480;y++)img.data.set(pixels.subarray((479-y)*360*4,(480-y)*360*4),y*360*4);ctx.putImageData(img,0,0);}
  finally{renderer.setRenderTarget(previous);target.dispose();avatar.dispose();board.mesh.geometry.dispose();board.mesh.material.dispose();board.texture.dispose();}
  return canvas;
}
