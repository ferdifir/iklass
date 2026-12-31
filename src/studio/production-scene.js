import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createStudioScene({scene,camera,renderer,curtains,boardCanvas,boardTexture,boardColor}) {
  const lights=scene.children.filter(o=>o.isLight);const defaults=lights.map(l=>({intensity:l.intensity,color:l.color.clone(),ground:l.groundColor?.clone()}));
  const originalExposure=renderer.toneMappingExposure;
  const board=boardCanvas.getContext('2d');
  const clockCanvas=document.createElement('canvas');clockCanvas.width=512;clockCanvas.height=512;const ctx=clockCanvas.getContext('2d');const clockTexture=new THREE.CanvasTexture(clockCanvas);clockTexture.colorSpace=THREE.SRGBColorSpace;
  const clock=new THREE.Mesh(new THREE.CircleGeometry(.39,64),new THREE.MeshBasicMaterial({map:clockTexture}));clock.position.set(0,3.98,-6.58);scene.add(clock);
  let composer,bokeh,output, renderPass, lastSize='', activeFocus=null, lastClock='';
  function setTime(hour,minute,second=0){const value=hour+':'+minute+':'+Math.floor(second);if(value===lastClock)return;lastClock=value;ctx.clearRect(0,0,512,512);ctx.save();ctx.translate(256,256);ctx.fillStyle='#443b31';ctx.beginPath();ctx.arc(0,0,254,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f5ead5';ctx.beginPath();ctx.arc(0,0,232,0,Math.PI*2);ctx.fill();ctx.fillStyle='#273440';ctx.font='bold 34px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';for(let i=1;i<=12;i++){const a=i*Math.PI/6;ctx.fillText(String(i),Math.sin(a)*185,-Math.cos(a)*185);}for(const [a,len,width,col]of [[(hour%12+minute/60)*Math.PI/6,112,14,'#263642'],[(minute+second/60)*Math.PI/30,169,10,'#263642'],[second*Math.PI/30,181,3,'#ae3838']]){ctx.strokeStyle=col;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.sin(a)*len,-Math.cos(a)*len);ctx.stroke();}ctx.restore();clockTexture.needsUpdate=true;}
  function writeBoard(text,color='#fff4d7',size=65){board.fillStyle=boardColor;board.fillRect(0,0,boardCanvas.width,boardCanvas.height);board.fillStyle=color;board.font='bold '+size+'px sans-serif';board.textBaseline='top';const lines=String(text).split('\n');lines.forEach((line,i)=>board.fillText(line,65,48+i*(size+20),boardCanvas.width-130));boardTexture.needsUpdate=true;}
  function lighting(value=1,color=null,exposure=originalExposure){lights.forEach((l,i)=>{l.intensity=defaults[i].intensity*value;l.color.copy(defaults[i].color);if(color)l.color.lerp(new THREE.Color(color),.65);});renderer.toneMappingExposure=exposure;}
  function setFocus(focus){activeFocus=focus;}
  function render(){if(!activeFocus||activeFocus.blur<=0){renderer.render(scene,camera);return;}if(!composer){composer=new EffectComposer(renderer);renderPass=new RenderPass(scene,camera);bokeh=new BokehPass(scene,camera,{focus:2,aperture:.004,maxblur:.012});output=new OutputPass();composer.addPass(renderPass);composer.addPass(bokeh);composer.addPass(output);}
    const size=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio(),key=size.x+'x'+size.y+'@'+ratio;if(key!==lastSize){composer.setPixelRatio(ratio);composer.setSize(size.x,size.y);lastSize=key;}
    bokeh.uniforms.focus.value=activeFocus.distance;bokeh.uniforms.aperture.value=activeFocus.blur*.006;bokeh.uniforms.maxblur.value=activeFocus.blur*.018;bokeh.uniforms.nearClip.value=camera.near;bokeh.uniforms.farClip.value=camera.far;composer.render();}
  return {writeBoard,setTime,lighting,setFocus,render,reset(){writeBoard('');setTime(7,15);lighting();activeFocus=null;curtains.resetStudio?.();camera.near=.025;camera.updateProjectionMatrix();},dispose(){composer?.dispose();bokeh?.dispose();output?.dispose();clock.geometry.dispose();clock.material.dispose();clockTexture.dispose();clock.removeFromParent();lighting();}};
}
