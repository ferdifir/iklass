import * as THREE from 'three';

function makeBackdropTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 440;
  const context = canvas.getContext('2d');
  const sky = context.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#93cbd5');
  sky.addColorStop(0.62, '#d1e5d6');
  sky.addColorStop(1, '#e4e1bd');
  context.fillStyle = sky;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = '#9dbd91';
  context.beginPath();
  context.moveTo(0, 250);
  context.quadraticCurveTo(240, 172, 470, 248);
  context.quadraticCurveTo(740, 305, 980, 222);
  context.quadraticCurveTo(1200, 170, 1400, 250);
  context.lineTo(1400, 440);
  context.lineTo(0, 440);
  context.closePath();
  context.fill();

  context.fillStyle = '#7f9f76';
  context.beginPath();
  context.moveTo(0, 300);
  context.quadraticCurveTo(270, 238, 520, 304);
  context.quadraticCurveTo(790, 365, 1060, 278);
  context.quadraticCurveTo(1260, 242, 1400, 302);
  context.lineTo(1400, 440);
  context.lineTo(0, 440);
  context.closePath();
  context.fill();

  // A distant tree line gives the low horizon scale without competing with the classroom.
  for (let x = -10; x < 1440; x += 34) {
    const height = 42 + ((x * 17) % 35 + 35) % 35;
    context.fillStyle = x % 3 === 0 ? '#52775d' : '#608466';
    context.beginPath();
    context.moveTo(x, 282);
    context.lineTo(x + 17, 282 - height);
    context.lineTo(x + 34, 282);
    context.closePath();
    context.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

function makeCloud(scene, z, y, speed, phase) {
  const cloud = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ color: '#f5f1df' });
  const puffs = [
    [-0.18, 0, -0.3, 0.48],
    [0, 0.08, 0.12, 0.62],
    [0.16, -0.02, 0.48, 0.42],
    [-0.1, -0.08, -0.58, 0.32],
  ];
  for (const [x, yOffset, zOffset, scale] of puffs) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(scale, 0), material);
    puff.position.set(x, yOffset, zOffset);
    puff.scale.y = 0.58;
    cloud.add(puff);
  }
  cloud.position.set(-6.65, y, z);
  cloud.userData.speed = speed;
  cloud.userData.phase = phase;
  cloud.userData.baseY = y;
  scene.add(cloud);
  return cloud;
}

function makeTree(scene, z, kind, scale = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09 * scale, 0.13 * scale, 0.72 * scale, 5),
    new THREE.MeshLambertMaterial({ color: '#76543b' }),
  );
  trunk.position.y = 0.36 * scale;
  tree.add(trunk);

  if (kind === 'pine') {
    const greens = ['#668d69', '#789c70', '#597f63'];
    for (let level = 0; level < 3; level++) {
      const height = (1.1 - level * 0.12) * scale;
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry((0.68 - level * 0.13) * scale, height, 6),
        new THREE.MeshLambertMaterial({ color: greens[level] }),
      );
      crown.position.y = (0.9 + level * 0.54) * scale;
      tree.add(crown);
    }
  } else {
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.78 * scale, 0),
      new THREE.MeshLambertMaterial({ color: '#789b69' }),
    );
    crown.position.y = 1.25 * scale;
    crown.scale.set(1, 0.9, 0.95);
    tree.add(crown);
    const secondCrown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.52 * scale, 0),
      new THREE.MeshLambertMaterial({ color: '#89a976' }),
    );
    secondCrown.position.set(0.35 * scale, 1.38 * scale, 0.13 * scale);
    tree.add(secondCrown);
  }

  tree.position.set(-6.95, 0, z);
  scene.add(tree);
  return tree;
}

export function createOutdoorView(scene) {
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(17.5, 4.4),
    new THREE.MeshBasicMaterial({ map: makeBackdropTexture(), side: THREE.DoubleSide }),
  );
  backdrop.position.set(-8.2, 2.2, 1.75);
  backdrop.rotation.y = Math.PI / 2;
  scene.add(backdrop);

  const trees = [
    makeTree(scene, -5.1, 'pine', 1.16),
    makeTree(scene, -4.35, 'round', 1.08),
    makeTree(scene, -2.1, 'round', 1.14),
    makeTree(scene, -0.4, 'pine', 1.02),
    makeTree(scene, 1.45, 'round', 1.12),
    makeTree(scene, 2.75, 'pine', 1.18),
    makeTree(scene, 4.35, 'round', 1.05),
    makeTree(scene, 5.1, 'pine', 1.12),
    makeTree(scene, 7.35, 'round', 1.08),
    makeTree(scene, 9.15, 'pine', 1.14),
  ];
  const clouds = [
    makeCloud(scene, -5.1, 2.9, 0.045, 0.2),
    makeCloud(scene, -1.5, 3.25, -0.035, 1.4),
    makeCloud(scene, 2.7, 2.85, 0.04, 2.8),
    makeCloud(scene, 5.4, 3.15, -0.03, 4.1),
    makeCloud(scene, 8.1, 2.95, 0.035, 5.3),
  ];

  function update(dt, time) {
    for (const cloud of clouds) {
      cloud.position.z += cloud.userData.speed * dt;
      if (cloud.position.z > 10.5) cloud.position.z = -8.5;
      if (cloud.position.z < -8.5) cloud.position.z = 10.5;
      cloud.position.y = cloud.userData.baseY + Math.sin(time * 0.35 + cloud.userData.phase) * 0.025;
    }
  }

  return { update, trees, clouds };
}
