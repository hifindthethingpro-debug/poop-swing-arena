import './style.css';
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x88d6f4);
scene.fog = new THREE.Fog(0x88d6f4, 18, 55);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 100);
camera.position.set(0, 1.7, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
document.body.appendChild(renderer.domElement);

document.body.appendChild(VRButton.createButton(renderer));
document.querySelector('button.xr-button')?.classList.add('hidden');

scene.add(new THREE.HemisphereLight(0xcaf1ff, 0x5e7041, 2.2));
const sun = new THREE.DirectionalLight(0xfff1c8, 3);
sun.position.set(-12, 25, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -30; sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
scene.add(sun);

const world = new THREE.Group();
scene.add(world);

function box(w, h, d, color, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: .85 })
  );
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true; mesh.castShadow = true;
  world.add(mesh);
  return mesh;
}

box(40, .25, 40, 0x7eb65a, 0, -.13, 0);
box(40, 1.2, .4, 0x9ab45a, 0, .55, -20);
box(40, 1.2, .4, 0x9ab45a, 0, .55, 20);
box(.4, 1.2, 40, 0x9ab45a, -20, .55, 0);
box(.4, 1.2, 40, 0x9ab45a, 20, .55, 0);

// Stylized trees and rocks around the arena.
for (let i = 0; i < 38; i++) {
  const angle = (i / 38) * Math.PI * 2;
  const radius = 19 + (i % 4) * 1.8;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(.28, .42, 3.5, 7),
    new THREE.MeshStandardMaterial({ color: 0x735238, roughness: 1 })
  );
  trunk.position.set(x, 1.75, z); trunk.castShadow = true; world.add(trunk);
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(1.7, 9, 7),
    new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0x4f8c3e : 0x609a43, roughness: 1 })
  );
  crown.position.set(x, 4.1, z); crown.scale.y = .85; crown.castShadow = true; world.add(crown);
}

function makePoop(x, y, z) {
  const group = new THREE.Group();
  const brown = new THREE.MeshStandardMaterial({ color: 0x75482f, roughness: .72, metalness: .02 });
  const layers = [
    [0, .25, .85, .6],
    [0, .55, .68, .48],
    [0, .82, .52, .36],
    [0, 1.02, .34, .23],
  ];
  for (const [lx, ly, rx, rz] of layers) {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(rx, 16, 10), brown);
    blob.position.set(lx, ly, 0);
    blob.scale.set(1, rz / rx, .82);
    blob.castShadow = true;
    group.add(blob);
  }
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.28, .55, 12), brown);
  tip.position.y = 1.27; tip.castShadow = true; group.add(tip);

  // Face makes the targets more playful than gross.
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x33231b });
  for (const ex of [-.19, .19]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.085, 10, 8), eyeMat);
    eye.position.set(ex, .74, .45); eye.scale.z = .35; group.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), pupilMat);
    pupil.position.set(ex, .74, .525); group.add(pupil);
  }
  group.position.set(x, y, z);
  group.userData.baseY = y;
  group.userData.phase = Math.random() * Math.PI * 2;
  scene.add(group);
  return group;
}

const targets = [];
const spawnPoints = [
  [-11, 0, -8], [11, 0, -10], [0, 0, -14],
  [-14, 0, 4], [14, 0, 5], [-7, 0, 12],
  [7, 0, 12], [-16, 0, -14], [16, 0, -2],
  [2, 0, 2], [-4, 0, -3], [11, 0, 14],
  [-11, 0, 16], [4, 0, 16], [0, 0, 7],
];
spawnPoints.forEach(p => targets.push(makePoop(...p)));

const player = new THREE.Group();
scene.add(player);
player.add(camera);

// Controller-free desktop gorilla rig.
const head = new THREE.Mesh(
  new THREE.SphereGeometry(.55, 16, 12),
  new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: .85 })
);
head.position.set(0, 1.55, 0); head.visible = false; player.add(head);

const desktopArms = [];
for (const side of [-1, 1]) {
  const arm = new THREE.Mesh(
    new THREE.CapsuleGeometry(.13, .72, 5, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: .9 })
  );
  arm.rotation.z = side * .55;
  arm.position.set(side * .62, 1.05, -.25);
  arm.visible = false;
  player.add(arm);
  desktopArms.push(arm);
}

const clock = new THREE.Clock();
const keys = {};
let yaw = 0;
let pitch = 0;
let score = 0;
let started = false;
let grabbed = null;
let grabOffset = new THREE.Vector3();
let roundStartedAt = 0;
let roundSeconds = 60;
let roundEnded = false;
let verticalVelocity = 0;
let onGround = true;

const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);

function hideMenu() {
  started = true;
  roundEnded = false;
  roundStartedAt = performance.now();
  roundSeconds = 60;
  document.getElementById('timer').textContent = roundSeconds;
  document.getElementById('roundModal').classList.remove('visible');
  document.getElementById('menu').classList.add('hidden');
}

document.getElementById('startDesktop').addEventListener('click', () => {
  hideMenu();
});
document.getElementById('startVR').addEventListener('click', () => {
  hideMenu();
  document.querySelector('button.xr-button')?.click();
});
document.getElementById('playAgain').addEventListener('click', resetRound);

function resetRound() {
  for (const target of targets) scene.remove(target);
  targets.length = 0;
  spawnPoints.forEach(p => targets.push(makePoop(...p)));
  score = 0;
  grabbed = null;
  player.position.set(0, 0, 8);
  document.getElementById('score').textContent = '0';
  document.getElementById('left').textContent = targets.length;
  hideMenu();
}

function endRound(won) {
  if (roundEnded) return;
  roundEnded = true;
  document.exitPointerLock?.();
  document.getElementById('roundTitle').textContent = won ? 'ARENA CLEAN!' : 'TIME UP!';
  document.getElementById('roundStats').textContent =
    `${score} targets cleaned in ${60 - roundSeconds} seconds`;
  document.getElementById('roundModal').classList.add('visible');
}

function playPop() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + .12);
    gain.gain.setValueAtTime(.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .13);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + .14);
  } catch (_) {}
}

document.addEventListener('keydown', e => { keys[e.code] = true; });
document.addEventListener('keydown', e => {
  if (e.code === 'Space' && onGround && started && !roundEnded) {
    verticalVelocity = 5.2;
    onGround = false;
  }
  if (e.code === 'KeyR' && started) resetRound();
});
document.addEventListener('keyup', e => { keys[e.code] = false; });
document.addEventListener('mousemove', e => {
  if (started && !renderer.xr.isPresenting) {
    yaw -= e.movementX * .002;
    pitch -= e.movementY * .002;
    pitch = THREE.MathUtils.clamp(pitch, -1.45, 1.45);
  }
});

document.addEventListener('mousedown', () => {
  if (!started || grabbed) return;
  raycaster.setFromCamera(center, camera);
  const hits = raycaster.intersectObjects(targets, true);
  if (!hits.length) return;
  let obj = hits[0].object;
  while (obj.parent && !targets.includes(obj)) obj = obj.parent;
  if (!targets.includes(obj)) return;
  grabbed = obj;
  grabOffset.copy(grabbed.position).sub(camera.position);
});
document.addEventListener('mouseup', () => {
  if (grabbed) smash(grabbed);
  grabbed = null;
});

function smash(target) {
  if (!targets.includes(target)) return;
  targets.splice(targets.indexOf(target), 1);
  target.userData.explode = true;
  score++;
  playPop();
  document.getElementById('score').textContent = score;
  document.getElementById('left').textContent = targets.length;
  for (let i = 0; i < 10; i++) {
    const shard = new THREE.Mesh(
      new THREE.SphereGeometry(.08 + Math.random() * .08, 7, 5),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0x8a5a3c : 0x5e3828 })
    );
    shard.position.copy(target.position);
    shard.userData.velocity = new THREE.Vector3(
      (Math.random() - .5) * 5, Math.random() * 4, (Math.random() - .5) * 5
    );
    shard.userData.life = 1;
    scene.add(shard);
  }
  target.visible = false;
  if (!targets.length) {
    endRound(true);
  }
}

// VR controllers with grab interactions.
const controllers = [];
const grabbing = [null, null];
const grabbedAt = [0, 0];
const controllerPrevious = [new THREE.Vector3(), new THREE.Vector3()];
const controllerVelocity = [new THREE.Vector3(), new THREE.Vector3()];
const controllerSampled = [false, false];

for (let i = 0; i < 2; i++) {
  const controller = renderer.xr.getController(i);
  controller.addEventListener('selectstart', () => {
    const pos = new THREE.Vector3();
    controller.getWorldPosition(pos);
    let nearest = null;
    let nearestDistance = .45;
    for (const target of targets) {
      const distance = target.getWorldPosition(new THREE.Vector3()).distanceTo(pos);
      if (distance < nearestDistance) { nearest = target; nearestDistance = distance; }
    }
    if (nearest) {
      grabbing[i] = nearest;
      grabbedAt[i] = performance.now();
      nearest.userData.grabbedBy = i;
    }
  });
  controller.addEventListener('selectend', () => {
    if (grabbing[i]) {
      const target = grabbing[i];
      target.userData.grabbedBy = null;
      if (controllerVelocity[i].length() > 2.1 || performance.now() - grabbedAt[i] > 500) smash(target);
      grabbing[i] = null;
    }
  });

  const hand = new THREE.Group();
  const palm = new THREE.Mesh(
    new THREE.SphereGeometry(.09, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: .9 })
  );
  palm.scale.set(1, .65, 1.25); palm.castShadow = true; hand.add(palm);
  for (const side of [-1, 1]) {
    const finger = new THREE.Mesh(
      new THREE.CapsuleGeometry(.035, .13, 4, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: .9 })
    );
    finger.position.set(side * .07, -.02, -.09); hand.add(finger);
  }
  controller.add(hand);
  player.add(controller);
  controllers.push(controller);
}

function updateDesktop(delta) {
  player.rotation.set(pitch, yaw, 0);
  const forward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, yaw, 0));
  const right = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, yaw, 0));
  const move = new THREE.Vector3();
  if (keys.KeyW) move.add(forward);
  if (keys.KeyS) move.sub(forward);
  if (keys.KeyD) move.add(right);
  if (keys.KeyA) move.sub(right);
  if (move.lengthSq()) {
    move.normalize().multiplyScalar(delta * 5);
    player.position.add(move);
  }
  player.position.x = THREE.MathUtils.clamp(player.position.x, -18, 18);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -18, 18);

  verticalVelocity -= 13 * delta;
  player.position.y += verticalVelocity * delta;
  if (player.position.y <= 0) {
    player.position.y = 0;
    verticalVelocity = 0;
    onGround = true;
  }
  camera.position.y = 1.7 + Math.sin(performance.now() * .012) * (move.lengthSq() ? .035 : 0);

  if (grabbed) {
    const point = new THREE.Vector3();
    raycaster.setFromCamera(center, camera);
    point.copy(raycaster.ray.origin).add(raycaster.ray.direction.multiplyScalar(2));
    grabbed.position.lerp(point, .22);
  }
}

function updateVR(delta) {
  for (let i = 0; i < controllers.length; i++) {
    const pos = new THREE.Vector3();
    controllers[i].getWorldPosition(pos);
    if (controllerSampled[i]) {
      controllerVelocity[i]
        .subVectors(controllers[i].position, controllerPrevious[i])
        .divideScalar(Math.max(delta, .001));
    } else {
      controllerVelocity[i].set(0, 0, 0);
      controllerSampled[i] = true;
    }
    controllerPrevious[i].copy(controllers[i].position);

    if (grabbing[i]) {
      grabbing[i].position.copy(pos);
      grabbing[i].quaternion.copy(controllers[i].quaternion);
    }
  }

  const session = renderer.xr.getSession();
  if (session) {
    const sources = [...session.inputSources].filter(source => source.gamepad);
    for (let index = 0; index < sources.length; index++) {
      const source = sources[index];
      if (!source.gamepad) continue;
      const axes = source.gamepad.axes;
      const thumbstick = axes.length >= 4 ? [axes[2] || 0, axes[3] || 0] : [0, 0];
      const trackpad = axes.length >= 2 ? [axes[0] || 0, axes[1] || 0] : [0, 0];
      const [stickX, stickY] = Math.hypot(...thumbstick) > .12 ? thumbstick : trackpad;
      const magnitude = Math.hypot(stickX, stickY);
      const deadzone = .18;
      const strength = magnitude <= deadzone ? 0 : Math.min(1, (magnitude - deadzone) / (1 - deadzone));
      if (!strength) continue;

      if (source.handedness === 'right' || (source.handedness === 'none' && index === 1)) {
        player.rotation.y -= stickX * strength * delta * 1.8;
      } else {
        const forward = camera.getWorldDirection(new THREE.Vector3());
        forward.y = 0;
        forward.normalize();
        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
        const move = forward.multiplyScalar(-stickY).add(right.multiplyScalar(stickX));
        if (move.lengthSq() > 1) move.normalize();
        player.position.addScaledVector(move, strength * delta * 4.5);
      }
    }
  }
  player.position.x = THREE.MathUtils.clamp(player.position.x, -18, 18);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -18, 18);
}

const shards = [];

renderer.setAnimationLoop(() => {
  const delta = Math.min(clock.getDelta(), .05);
  const time = performance.now() * .001;

  if (started && !roundEnded) {
    const elapsed = Math.floor((performance.now() - roundStartedAt) / 1000);
    roundSeconds = Math.max(0, 60 - elapsed);
    document.getElementById('timer').textContent = roundSeconds;
    if (roundSeconds <= 0) endRound(false);
  }

  for (const target of [...targets]) {
    target.position.y = target.userData.baseY + Math.sin(time * 2 + target.userData.phase) * .09;
    target.rotation.y += delta * .35;
  }

  if (started) {
    if (renderer.xr.isPresenting) updateVR(delta);
    else updateDesktop(delta);
  }

  for (const shard of [...scene.children]) {
    if (!shard.userData.velocity) continue;
    shard.userData.velocity.y -= delta * 9;
    shard.position.addScaledVector(shard.userData.velocity, delta);
    shard.userData.life -= delta;
    if (shard.position.y < .05) {
      shard.position.y = .05;
      shard.userData.velocity.y *= -.35;
      shard.userData.velocity.x *= .7;
      shard.userData.velocity.z *= .7;
    }
    if (shard.userData.life <= 0) scene.remove(shard);
  }

  if (!renderer.xr.isPresenting) {
    player.rotation.set(pitch, yaw, 0);
  }
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
