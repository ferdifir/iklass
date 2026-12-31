import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { readScript } from '../src/studio/naskah.js';
import { classroomMarks,createPlayback } from '../src/studio/playback.js';
import { createClassroomCurtains } from '../src/classroom/classroom_curtains.js';
const marks=classroomMarks(10.5,.42);
const read=name=>fs.readFileSync(new URL('../src/studio/'+name,import.meta.url),'utf8');
const base=()=>JSON.parse(read('contoh-rendra.json'));
const mockContext=()=>new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:t=>({width:t.length*20})},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
function makeCanvas(){const ctx=mockContext();return {width:0,height:0,getContext:()=>ctx};}
// The scene test uses real Three.js meshes, vectors, and animation states. Only DOM canvas and actual GPU rendering are stubbed.
globalThis.document={createElement:()=>makeCanvas()};
function harness(source){const script=readScript(source,marks),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),entryDoor=new THREE.Group(),curtains=createClassroomCurtains(scene,[-4.5,-1,2.5,6]),subtitle={};let board='',clock=[],light=1,focus=null,rt=null;
  const renderer={getRenderTarget:()=>rt,setRenderTarget:v=>rt=v,render(){},readRenderTargetPixels(t,x,y,w,h,pixels){pixels.fill(255);}};
  const productionScene={reset(){board='';clock=[];light=1;focus=null;curtains.resetStudio();},writeBoard:t=>board=t,setTime:(...t)=>clock=t,lighting:v=>light=v,setFocus:v=>focus=v};
  const playback=createPlayback({script,scene,camera,renderer,productionScene,entryDoor,curtains,floorHeightAt:(x,z)=>z<=-4.3?.42:z>=-3.15?0:(-3.15-z)/1.15*.42,rear:10.5,subtitle});
  return {playback,scene,camera,script,subtitle,prop:n=>scene.getObjectByName('studio-prop:'+n),actor:n=>scene.getObjectByName('studio-actor:'+n),get board(){return board;},get clock(){return clock;},get light(){return light;},get focus(){return focus;}};
}
test('legacy examples and Rendra validate',()=>{for(const name of ['contoh.json','contoh-belajar.json','contoh-rendra.json'])assert.ok(readScript(read(name),marks).cues.length);const s=readScript(read('contoh-rendra.json'),marks);assert.equal(Object.keys(s.pemeran).length,21);assert.equal(s.pemeran['Bimo'].di,'kursi-3');});
test('reject invalid v2 actions and time',()=>{const v=base();v.abaAba.push({detik:1,aksi:'centang-absen',siapa:'X',benda:'absen',nama:'Rendra',hadir:true,durasi:1});assert.throws(()=>readScript(JSON.stringify(v),marks));v.abaAba.pop();v.abaAba.push({detik:152,aksi:'audio',efek:'bel-sekolah',durasi:4});assert.throws(()=>readScript(JSON.stringify(v),marks));v.abaAba.pop();v.versi=1;assert.throws(()=>readScript(JSON.stringify(v),marks));});
test('Rendra scenic playback reaches each reveal and rewinds',()=>{const h=harness(read('contoh-rendra.json'));const {playback,prop,actor,camera}=h;assert.equal(prop('kursi-rendra').visible,false);assert.equal(prop('foto-bimo').visible,false);assert.equal(prop('troli-kursi').children[0].children.filter(x=>x.visible).length,21);playback.seek(19.5);assert.equal(prop('kursi-rendra').visible,true);assert.equal(prop('troli-kursi').children[0].children.filter(x=>x.visible).length,20);assert.ok(Math.abs(prop('kursi-rendra').position.z+3)<.01);assert.ok(Math.abs(prop('kursi-rendra').rotation.y-Math.PI)<.01);playback.seek(65);assert.match(h.board,/1945/);playback.seek(85);assert.ok(h.light<.8);playback.seek(92);assert.equal(prop('foto-bimo').visible,true);playback.seek(115);assert.ok(actor('Bimo'));assert.ok(h.focus);playback.seek(150);assert.equal(prop('buku-misteri').userData.page.visible,true);assert.ok(camera.position.toArray().every(Number.isFinite));const p=prop('buku-misteri').userData.page.rotation.z;playback.seek(150.25);assert.notEqual(prop('buku-misteri').userData.page.rotation.z,p);playback.seek(153);assert.equal(prop('buku-misteri').userData.page.visible,false);playback.rewind();assert.equal(prop('kursi-rendra').visible,false);assert.equal(prop('foto-bimo').visible,false);assert.equal(h.light,1);assert.equal(h.board,'');playback.seek(92);assert.equal(prop('foto-bimo').visible,true);playback.dispose();assert.equal(h.scene.getObjectByName('studio-playback'),undefined);});
test('legacy pencil episode playback and rewind',()=>{const h=harness(read('contoh-belajar.json'));h.playback.seek(17);h.playback.rewind();assert.equal(h.prop('pensil').parent.name,'studio-playback');h.playback.dispose();});
