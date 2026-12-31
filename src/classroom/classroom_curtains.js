import * as THREE from 'three';

const WINDOW_WIDTH = 2.35;
const CURTAIN_HEIGHT = 1.58;
const CLOSED_LEAF_WIDTH = WINDOW_WIDTH / 2;
const OPEN_LEAF_WIDTH = 0.34;
const CURTAIN_X = -5.72;
const CURTAIN_Y = 2.65;
const FOLD_COUNT = 7;
const FOLD_MATERIALS = [
  new THREE.MeshLambertMaterial({ color: '#829789' }),
  new THREE.MeshLambertMaterial({ color: '#71877a' }),
  new THREE.MeshLambertMaterial({ color: '#91a598' }),
];
const ROD_MATERIAL = new THREE.MeshLambertMaterial({ color: '#896b4d' });
const RING_MATERIAL = new THREE.MeshLambertMaterial({ color: '#b99666' });

export function createClassroomCurtains(scene, windowCenters) {
  const windows = windowCenters.map((centerZ, index) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, WINDOW_WIDTH + 0.18, 8), ROD_MATERIAL);
    rod.name = `curtain rod ${index + 1}`;
    rod.rotation.x = Math.PI / 2;
    rod.position.set(CURTAIN_X, 3.51, centerZ);
    scene.add(rod);

    const leaves = [-1, 1].map((side) => {
      const group = new THREE.Group();
      group.name = `curtain ${index + 1} ${side < 0 ? 'left' : 'right'}`;
      group.position.set(CURTAIN_X, CURTAIN_Y, centerZ + side * CLOSED_LEAF_WIDTH / 2);

      const foldWidth = CLOSED_LEAF_WIDTH / FOLD_COUNT;
      for (let fold = 0; fold < FOLD_COUNT; fold += 1) {
        const pleat = new THREE.Mesh(new THREE.BoxGeometry(0.055, CURTAIN_HEIGHT, foldWidth + 0.012), FOLD_MATERIALS[fold % FOLD_MATERIALS.length].clone());
        pleat.userData.studioPleat = true;
        pleat.position.z = -CLOSED_LEAF_WIDTH / 2 + (fold + 0.5) * foldWidth;
        group.add(pleat);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 5, 8), RING_MATERIAL);
        ring.position.set(0, 0.84, pleat.position.z);
        group.add(ring);
      }

      scene.add(group);
      return { group, side };
    });

    return { centerZ, leaves, open: false };
  });

  function setOpen(index, open) {
    const curtain = windows[index];
    if (!curtain) return false;
    curtain.open = Boolean(open);
    for (const { group, side } of curtain.leaves) {
      const targetWidth = curtain.open ? OPEN_LEAF_WIDTH : CLOSED_LEAF_WIDTH;
      group.userData.targetZ = curtain.centerZ + side * (WINDOW_WIDTH / 2 - targetWidth / 2);
      group.userData.targetScaleZ = curtain.open ? OPEN_LEAF_WIDTH / CLOSED_LEAF_WIDTH : 1;
    }
    return true;
  }

  function toggle(index) {
    const curtain = windows[index];
    if (!curtain) return null;
    setOpen(index, !curtain.open);
    return curtain.open;
  }

  function applyNetworkState(state) {
    if (!Array.isArray(state)) return;
    state.forEach((open, index) => setOpen(index, open));
  }

  function update(dt) {
    const blend = 1 - Math.exp(-Math.max(0, dt) * 12);
    for (const curtain of windows) {
      for (const { group } of curtain.leaves) {
        const targetZ = group.userData.targetZ ?? group.position.z;
        const targetScaleZ = group.userData.targetScaleZ ?? 1;
        group.position.z += (targetZ - group.position.z) * blend;
        group.scale.z += (targetScaleZ - group.scale.z) * blend;
        if (Math.abs(targetZ - group.position.z) < 0.002) group.position.z = targetZ;
        if (Math.abs(targetScaleZ - group.scale.z) < 0.002) group.scale.z = targetScaleZ;
      }
    }
  }

  windows.forEach((_, index) => setOpen(index, true));

  return {
    getNetworkState: () => windows.map(curtain => curtain.open),
    setOpen,
    toggle,
    applyNetworkState,
    update,
    studioWind(index, amount, time, color) {
      const curtain = windows[index]; if (!curtain) return;
      for (const {group,side} of curtain.leaves) {
        group.children.filter(p=>p.userData.studioPleat).forEach((pleat,i)=>{
          const tilt=amount*(.12*Math.sin(time*3.4+i*.6+side)+.08*Math.sin(time*6.1+i*.9));
          pleat.rotation.z=tilt; pleat.position.x=-Math.sin(tilt)*CURTAIN_HEIGHT/2;
          if(color)pleat.material.color.set(color);
        });
      }
    },
    resetStudio() {
      windows.forEach((curtain,index)=>{setOpen(index,true);curtain.leaves.forEach(({group})=>group.children.filter(p=>p.userData.studioPleat).forEach((pleat,i)=>{pleat.rotation.z=0;pleat.position.x=0;pleat.material.color.copy(FOLD_MATERIALS[i%FOLD_MATERIALS.length].color);}));});update(2);
    },
  };
}
