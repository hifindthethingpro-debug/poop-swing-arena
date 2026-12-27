import './style.css';
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bd9ed);
scene.fog = new THREE.Fog(0x9bd9ed, 25, 65);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 100);
camera.position.set(0, 1.65, 4.8);
camera.rotation.x = -0.1;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.appendChild(renderer.domElement);

const xrButton = VRButton.createButton(renderer);
xrButton.style.display = 'none';
document.body.appendChild(xrButton);

scene.add(new THREE.HemisphereLight(0xdaf5ff, 0x777c56, 2));
const sun = new THREE.DirectionalLight(0xfff0cb, 2.5);
sun.position.set(-7, 12, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

// All props and scenery live in this group. Moving the room, rather than the
// tracked XR camera/controllers, keeps hands aligned while using the sticks.
const world = new THREE.Group();
scene.add(world);

function addBox(parent, size, color, position, roughness = 0.85) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshStandardMaterial({ color, roughness })
  );
  mesh.position.set(...position);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

addBox(world, [100, 0.2, 100], 0x83b968, [0, -0.1, 0]);

const table = new THREE.Group();
world.add(table);
const TABLE_TOP = 1.04;
const TABLE_WIDTH = 2.8;
const TABLE_DEPTH = 1.7;
const TABLE_Z = -1.25;
const GROUND_HAND_REACH = 0.95;
addBox(table, [TABLE_WIDTH, 0.16, TABLE_DEPTH], 0xb47847, [0, TABLE_TOP, TABLE_Z]);
addBox(table, [TABLE_WIDTH + 0.08, 0.1, TABLE_DEPTH + 0.08], 0xe4b76e, [0, TABLE_TOP + 0.12, TABLE_Z]);
for (const x of [-1.22, 1.22]) {
  for (const z of [TABLE_Z - 0.68, TABLE_Z + 0.68]) {
    addBox(table, [0.16, TABLE_TOP, 0.16], 0x795135, [x, TABLE_TOP / 2, z]);
  }
}

const brownMaterial = new THREE.MeshStandardMaterial({ color: 0x75482f, roughness: 0.78 });
const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0xfff8dc });
const pupilMaterial = new THREE.MeshStandardMaterial({ color: 0x33231b });

function makePoop(x, z) {
  const poop = new THREE.Group();
  const layers = [
    [0.31, 0.39, 0.29],
    [0.58, 0.31, 0.24],
    [0.79, 0.23, 0.18],
    [0.96, 0.15, 0.13],
  ];
  for (const [y, radius, height] of layers) {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 10), brownMaterial);
    blob.position.y = y;
    blob.scale.y = height / radius;
    blob.castShadow = true;
    poop.add(blob);
  }
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.28, 12), brownMaterial);
  tip.position.y = 1.12;
  tip.castShadow = true;
  poop.add(tip);
  for (const eyeX of [-0.105, 0.105]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), eyeMaterial);
    eye.position.set(eyeX, 0.68, 0.285);
    eye.scale.z = 0.4;
    poop.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 6), pupilMaterial);
    pupil.position.set(eyeX, 0.68, 0.31);
    poop.add(pupil);
  }
  poop.position.set(x, TABLE_TOP + 0.18, z);
  poop.userData.velocity = new THREE.Vector3();
  poop.userData.startPosition = poop.position.clone();
  poop.userData.heldBy = -1;
  poop.userData.respawnAt = 0;
  world.add(poop);
  return poop;
}

const props = [];
for (const [x, z] of [
  [-0.9, TABLE_Z - 0.42], [0, TABLE_Z - 0.42], [0.9, TABLE_Z - 0.42],
  [-0.9, TABLE_Z + 0.42], [0, TABLE_Z + 0.42], [0.9, TABLE_Z + 0.42],
]) props.push(makePoop(x, z));

const keys = {};
let started = false;
let desktopYaw = 0;
let desktopPitch = -0.1;
let desktopVelocityY = 0;
let vrVerticalVelocity = 0;
const desktopEyeHeight = 1.65;
const pointer = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const up = new THREE.Vector3(0, 1, 0);
let desktopGrab = null;
let desktopHoldDistance = 2;
let desktopLastPosition = new THREE.Vector3();
let desktopGrabVelocity = new THREE.Vector3();

function startGame(enterVR = false) {
  started = true;
  document.getElementById('menu').classList.add('hidden');
  if (enterVR) xrButton.click();
}
document.getElementById('startDesktop').addEventListener('click', () => startGame());
document.getElementById('startVR').addEventListener('click', () => startGame(true));
document.getElementById('resetProps').addEventListener('click', resetProps);

function resetProps() {
  for (const prop of props) {
    prop.visible = true;
    prop.position.copy(prop.userData.startPosition);
    prop.rotation.set(0, 0, 0);
    prop.userData.velocity.set(0, 0, 0);
    prop.userData.heldBy = -1;
    prop.userData.respawnAt = 0;
  }
}

document.addEventListener('keydown', event => {
  keys[event.code] = true;
  if (event.code === 'Space' && !renderer.xr.isPresenting && camera.position.y <= desktopEyeHeight + 0.01) {
    desktopVelocityY = 4.5;
  }
  if (event.code === 'KeyR') resetProps();
});
document.addEventListener('keyup', event => { keys[event.code] = false; });
document.addEventListener('mousemove', event => {
  if (renderer.xr.isPresenting) return;
  if (document.pointerLockElement === renderer.domElement) {
    desktopYaw -= event.movementX * 0.002;
    desktopPitch = THREE.MathUtils.clamp(desktopPitch - event.movementY * 0.002, -1.2, 1.2);
    pointer.set(0, 0);
  } else {
    setPointer(event);
    if (event.buttons === 2) {
      desktopYaw -= event.movementX * 0.002;
      desktopPitch = THREE.MathUtils.clamp(desktopPitch - event.movementY * 0.002, -1.2, 1.2);
    }
  }
});
renderer.domElement.addEventListener('contextmenu', event => event.preventDefault());

function setPointer(event) {
  const bounds = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
}

function findProp(ray) {
  const hits = raycaster.intersectObjects(props, true);
  for (const hit of hits) {
    let object = hit.object;
    while (object.parent && !props.includes(object)) object = object.parent;
    if (props.includes(object) && object.visible && object.userData.heldBy === -1) {
      return { prop: object, hit };
    }
  }
  return null;
}

renderer.domElement.addEventListener('mousedown', event => {
  if (!started || renderer.xr.isPresenting) return;
  if (event.button === 2 && desktopGrab) {
    squish(desktopGrab);
    desktopGrab = null;
    return;
  }
  if (event.button !== 0) return;
  setPointer(event);
  raycaster.setFromCamera(pointer, camera);
  const result = findProp(raycaster);
  if (!result) {
    renderer.domElement.requestPointerLock?.();
    return;
  }
  desktopGrab = result.prop;
  desktopGrab.userData.heldBy = 2;
  desktopHoldDistance = Math.max(1.1, camera.position.distanceTo(world.localToWorld(desktopGrab.position.clone())));
  desktopLastPosition.copy(desktopGrab.position);
  desktopGrabVelocity.set(0, 0, 0);
});

document.addEventListener('mouseup', event => {
  if (event.button !== 0 || !desktopGrab) return;
  desktopGrab.userData.heldBy = -1;
  desktopGrab.userData.velocity.copy(desktopGrabVelocity).clampLength(0, 12);
  desktopGrab = null;
});

function moveWorld(direction, distance) {
  const flat = direction.clone();
  flat.y = 0;
  if (flat.lengthSq() === 0) return;
  world.position.addScaledVector(flat.normalize(), distance);
}

function turnWorld(radians) {
  if (!radians) return;
  const pivot = camera.getWorldPosition(new THREE.Vector3());
  world.position.sub(pivot).applyAxisAngle(up, radians).add(pivot);
  world.rotation.y += radians;
}

const controllers = [];
const controllerVelocities = [new THREE.Vector3(), new THREE.Vector3()];
const previousControllerPositions = [new THREE.Vector3(), new THREE.Vector3()];
const controllerSampled = [false, false];
const controllerWasBraced = [false, false];
const handVisualLocal = [new THREE.Vector3(), new THREE.Vector3()];
const handFallVelocity = [0, 0];
const handFalling = [false, false];
const handOnGround = [false, false];
const heldProps = [null, null];
const handMeshes = [];

function makeHand() {
  const hand = new THREE.Group();
  hand.visible = false;
  const skin = new THREE.MeshStandardMaterial({ color: 0x785844, roughness: 0.85 });
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 9), skin);
  palm.scale.set(0.9, 0.65, 1.15);
  hand.add(palm);
  for (let finger = 0; finger < 4; finger++) {
    const digit = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.12, 4, 6), skin);
    digit.position.set((finger - 1.5) * 0.047, -0.01, -0.13);
    digit.rotation.x = -0.22;
    hand.add(digit);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.1, 4, 6), skin);
  thumb.position.set(-0.11, -0.01, -0.025);
  thumb.rotation.z = 0.8;
  hand.add(thumb);
  scene.add(hand);
  return hand;
}

function grabWithController(index) {
  const controller = controllers[index];
  const handPosition = controller.getWorldPosition(new THREE.Vector3());
  let nearest;
  let nearestDistance = 0.65;
  for (const prop of props) {
    if (!prop.visible || prop.userData.heldBy !== -1) continue;
    const distance = prop.getWorldPosition(new THREE.Vector3()).distanceTo(handPosition);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = prop;
    }
  }
  if (!nearest) return;
  nearest.userData.heldBy = index;
  nearest.userData.velocity.set(0, 0, 0);
  heldProps[index] = nearest;
}

function releaseFromController(index) {
  const prop = heldProps[index];
  if (!prop) return;
  prop.userData.heldBy = -1;
  prop.userData.velocity
    .copy(controllerVelocities[index])
    .applyQuaternion(world.quaternion.clone().invert())
    .clampLength(0, 12);
  heldProps[index] = null;
}

for (let index = 0; index < 2; index++) {
  const controller = renderer.xr.getController(index);
  const hand = makeHand();
  handMeshes.push(hand);
  controller.addEventListener('connected', () => { hand.visible = true; });
  controller.addEventListener('disconnected', () => {
    hand.visible = false;
    releaseFromController(index);
  });
  controller.addEventListener('selectstart', () => grabWithController(index));
  controller.addEventListener('selectend', () => releaseFromController(index));
  controller.addEventListener('squeezestart', () => {
    if (heldProps[index]) {
      squish(heldProps[index]);
      heldProps[index] = null;
    }
  });
  scene.add(controller);
  controllers.push(controller);
}

function axisPair(axes) {
  const stick = axes.length >= 4 ? [axes[2] || 0, axes[3] || 0] : [0, 0];
  const pad = axes.length >= 2 ? [axes[0] || 0, axes[1] || 0] : [0, 0];
  return Math.hypot(...stick) > 0.12 ? stick : pad;
}

function applyDeadzone(x, y) {
  const magnitude = Math.hypot(x, y);
  const deadzone = 0.18;
  if (magnitude <= deadzone) return [0, 0];
  const strength = Math.min(1, (magnitude - deadzone) / (1 - deadzone));
  return [x / magnitude * strength, y / magnitude * strength];
}

function updateVR(delta) {
  const session = renderer.xr.getSession();
  if (session) {
    for (let index = 0; index < session.inputSources.length; index++) {
      const source = session.inputSources[index];
      if (!source.gamepad) continue;
      const [rawX, rawY] = axisPair(source.gamepad.axes);
      const [x, y] = applyDeadzone(rawX, rawY);
      if (!x && !y) continue;

      const isRight = source.handedness === 'right' || (source.handedness === 'none' && index === 1);
      if (isRight) {
        turnWorld(x * delta * 1.8);
      }
    }
  }
  world.updateMatrixWorld(true);

  for (let index = 0; index < controllers.length; index++) {
    const controller = controllers[index];
    const position = controller.position;
    if (controllerSampled[index]) {
      controllerVelocities[index]
        .subVectors(position, previousControllerPositions[index])
        .divideScalar(Math.max(delta, 0.001));
    } else {
      controllerVelocities[index].set(0, 0, 0);
      controllerSampled[index] = true;
    }

    const held = heldProps[index];
    if (held) {
      const handWorldPosition = controller.getWorldPosition(new THREE.Vector3());
      held.position.copy(world.worldToLocal(handWorldPosition));
      controllerWasBraced[index] = false;
    } else {
      const handWorldPosition = controller.getWorldPosition(new THREE.Vector3());
      const handLocalPosition = world.worldToLocal(handWorldPosition.clone());
      const onGround = handOnGround[index];
      const onTable =
        Math.abs(handLocalPosition.y - (TABLE_TOP + 0.22)) <= 0.18 &&
        Math.abs(handLocalPosition.x) <= TABLE_WIDTH / 2 + 0.2 &&
        Math.abs(handLocalPosition.z - TABLE_Z) <= TABLE_DEPTH / 2 + 0.2;
      const braced = onGround || onTable;

      if (braced && controllerWasBraced[index] && controllerSampled[index]) {
        const handDelta = controllerVelocities[index].clone().multiplyScalar(delta);
        if (handDelta.length() > 0.12) handDelta.setLength(0.12);
        if (handDelta.length() > 0.001) {
          world.position.addScaledVector(handDelta, 1.15);
          if (handDelta.y < 0) {
            vrVerticalVelocity = Math.max(vrVerticalVelocity, -handDelta.y / delta * 0.8);
          }
          world.position.x = THREE.MathUtils.clamp(world.position.x, -16, 16);
          world.position.z = THREE.MathUtils.clamp(world.position.z, -16, 16);
          world.updateMatrixWorld(true);
        }
      }
      controllerWasBraced[index] = braced;
    }
    const handWorldPosition = controller.getWorldPosition(new THREE.Vector3());
    const handLocalPosition = world.worldToLocal(handWorldPosition.clone());
    const handLocalClamped = handVisualLocal[index];
    const onTable =
      Math.abs(handLocalPosition.x) <= TABLE_WIDTH / 2 + 0.1 &&
      Math.abs(handLocalPosition.z - TABLE_Z) <= TABLE_DEPTH / 2 + 0.1;
    const tableSurface = TABLE_TOP + 0.22;
    if (
      onTable &&
      handLocalPosition.y < tableSurface &&
      handLocalPosition.y > tableSurface - 0.35
    ) {
      handFalling[index] = false;
      handOnGround[index] = false;
      handFallVelocity[index] = 0;
      handLocalClamped.copy(handLocalPosition);
      handLocalClamped.y = tableSurface;
    } else if (handLocalPosition.y <= GROUND_HAND_REACH) {
      if (!handFalling[index]) {
        handFalling[index] = true;
        handFallVelocity[index] = 0;
        handLocalClamped.copy(handLocalPosition);
      }
      handLocalClamped.x = handLocalPosition.x;
      handLocalClamped.z = handLocalPosition.z;
      handFallVelocity[index] -= 9.8 * delta;
      handLocalClamped.y += handFallVelocity[index] * delta;
      if (handLocalClamped.y <= 0.08) {
        handLocalClamped.y = 0.08;
        handFallVelocity[index] = 0;
        handOnGround[index] = true;
      } else {
        handOnGround[index] = false;
      }
    } else {
      handFalling[index] = false;
      handOnGround[index] = false;
      handFallVelocity[index] = 0;
      handLocalClamped.copy(handLocalPosition);
    }
    handMeshes[index].position.copy(world.localToWorld(handLocalClamped));
    handMeshes[index].quaternion.copy(controller.getWorldQuaternion(new THREE.Quaternion()));
    previousControllerPositions[index].copy(position);
  }

  vrVerticalVelocity -= 9.8 * delta;
  world.position.y -= vrVerticalVelocity * delta;
  if (world.position.y > 0) {
    world.position.y = 0;
    vrVerticalVelocity = 0;
  }
  world.updateMatrixWorld(true);
}

function updateDesktop(delta) {
  camera.rotation.set(desktopPitch, desktopYaw, 0, 'YXZ');
  const forward = camera.getWorldDirection(new THREE.Vector3());
  forward.y = 0;
  forward.normalize();
  const right = new THREE.Vector3().crossVectors(forward, up).normalize();
  const movement = new THREE.Vector3();
  if (keys.KeyW) movement.add(forward);
  if (keys.KeyS) movement.sub(forward);
  if (keys.KeyD) movement.add(right);
  if (keys.KeyA) movement.sub(right);
  if (movement.lengthSq()) moveWorld(movement.normalize(), -4.2 * delta);

  if (desktopGrab) {
    raycaster.setFromCamera(pointer, camera);
    const desiredWorld = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, desktopHoldDistance);
    const desiredLocal = world.worldToLocal(desiredWorld);
    desktopGrabVelocity.subVectors(desiredLocal, desktopLastPosition).divideScalar(Math.max(delta, 0.001));
    desktopGrab.position.copy(desiredLocal);
    desktopLastPosition.copy(desiredLocal);
  }

  desktopVelocityY -= 14 * delta;
  camera.position.y += desktopVelocityY * delta;
  if (camera.position.y < desktopEyeHeight) {
    camera.position.y = desktopEyeHeight;
    desktopVelocityY = 0;
  }
}

function squish(prop) {
  if (!prop || !prop.visible) return;
  prop.visible = false;
  prop.userData.heldBy = -1;
  prop.userData.velocity.set(0, 0, 0);
  prop.userData.respawnAt = performance.now() + 5000;
}

function updateProps(delta, now) {
  const tableHalfWidth = TABLE_WIDTH / 2;
  const tableHalfDepth = TABLE_DEPTH / 2;
  for (const prop of props) {
    if (!prop.visible) {
      if (prop.userData.respawnAt && now >= prop.userData.respawnAt) {
        prop.visible = true;
        prop.position.copy(prop.userData.startPosition);
        prop.userData.respawnAt = 0;
      }
      continue;
    }
    if (prop.userData.heldBy !== -1) continue;

    const velocity = prop.userData.velocity;
    velocity.y -= 9.8 * delta;
    prop.position.addScaledVector(velocity, delta);
    prop.rotation.x += velocity.z * delta * 0.55;
    prop.rotation.z -= velocity.x * delta * 0.55;

    const inTableBounds =
      Math.abs(prop.position.x) < tableHalfWidth - 0.25 &&
      Math.abs(prop.position.z - TABLE_Z) < tableHalfDepth - 0.25;
    const surfaceY = inTableBounds ? TABLE_TOP + 0.2 : 0.06;
    if (prop.position.y < surfaceY) {
      const impact = Math.abs(velocity.y);
      prop.position.y = surfaceY;
      if (impact > 10) {
        squish(prop);
        continue;
      }
      velocity.y = impact > 1.1 ? impact * 0.22 : 0;
      velocity.x *= 0.78;
      velocity.z *= 0.78;
      prop.rotation.x *= 0.7;
      prop.rotation.z *= 0.7;
      if (Math.abs(velocity.x) + Math.abs(velocity.z) < 0.08) {
        velocity.x = 0;
        velocity.z = 0;
      }
    }
    if (Math.abs(prop.position.x) > 18 || Math.abs(prop.position.z) > 18) {
      prop.position.copy(prop.userData.startPosition);
      velocity.set(0, 0, 0);
    }
  }
}

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const delta = Math.min(clock.getDelta(), 0.04);
  const now = performance.now();
  if (started) {
    if (renderer.xr.isPresenting) updateVR(delta);
    else updateDesktop(delta);
    updateProps(delta, now);
  }
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
