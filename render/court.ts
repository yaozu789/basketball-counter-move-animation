import * as THREE from "three";

const COURT_WIDTH = 15.2;
const BASELINE_Z = -6.8;
const HALF_COURT_Z = 7.2;
const HOOP_Z = -5.72;
const LINE_Y = 0.023;

const addStripe = (
  group: THREE.Group,
  width: number,
  depth: number,
  x: number,
  z: number,
  material: THREE.Material,
): void => {
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(width, 0.018, depth), material);
  stripe.position.set(x, LINE_Y, z);
  group.add(stripe);
};

const addArc = (
  group: THREE.Group,
  centerZ: number,
  radius: number,
  start: number,
  end: number,
  material: THREE.Material,
): void => {
  const points: THREE.Vector3[] = [];
  for (let index = 0; index <= 64; index += 1) {
    const angle = start + ((end - start) * index) / 64;
    points.push(
      new THREE.Vector3(Math.cos(angle) * radius, LINE_Y, centerZ + Math.sin(angle) * radius),
    );
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const arc = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.026, 6, false), material);
  group.add(arc);
};

const createCourtLines = (): THREE.Group => {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: 0xeaf2ed });

  addStripe(group, COURT_WIDTH, 0.052, 0, BASELINE_Z, material);
  addStripe(group, COURT_WIDTH, 0.052, 0, HALF_COURT_Z, material);
  addStripe(group, 0.052, HALF_COURT_Z - BASELINE_Z, -7.57, 0.2, material);
  addStripe(group, 0.052, HALF_COURT_Z - BASELINE_Z, 7.57, 0.2, material);

  const freeThrowZ = -0.94;
  addStripe(group, 0.052, freeThrowZ - BASELINE_Z, -2.44, -3.87, material);
  addStripe(group, 0.052, freeThrowZ - BASELINE_Z, 2.44, -3.87, material);
  addStripe(group, 4.92, 0.052, 0, freeThrowZ, material);
  addArc(group, freeThrowZ, 1.8, 0, Math.PI * 2, material);

  const threeRadius = 7.24;
  const cornerX = 6.7;
  const joinAngle = Math.acos(cornerX / threeRadius);
  const joinZ = HOOP_Z + Math.sin(joinAngle) * threeRadius;
  addStripe(group, 0.052, joinZ - BASELINE_Z, -cornerX, (joinZ + BASELINE_Z) / 2, material);
  addStripe(group, 0.052, joinZ - BASELINE_Z, cornerX, (joinZ + BASELINE_Z) / 2, material);
  addArc(group, HOOP_Z, threeRadius, joinAngle, Math.PI - joinAngle, material);
  addArc(group, HOOP_Z, 1.22, 0, Math.PI, material);

  return group;
};

const createHoop = (): THREE.Group => {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    color: 0x243039,
    roughness: 0.55,
    metalness: 0.65,
  });
  const boardMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xdce6e8,
    transparent: true,
    opacity: 0.3,
    roughness: 0.2,
    transmission: 0.1,
  });
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: 0xb95720,
    roughness: 0.38,
    metalness: 0.45,
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.55, 12), metal);
  pole.position.set(0, 1.78, -7.32);
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 1.02), metal);
  arm.position.set(0, 3.34, -6.86);
  arm.castShadow = true;
  group.add(arm);

  const board = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.08, 0.055), boardMaterial);
  board.position.set(0, 3.48, -6.36);
  board.castShadow = true;
  group.add(board);

  const boardFrame = new THREE.Group();
  addStripe(boardFrame, 1.9, 0.035, 0, 0, rimMaterial);
  addStripe(boardFrame, 1.9, 0.035, 0, 1.08, rimMaterial);
  addStripe(boardFrame, 0.035, 1.08, -0.94, 0.54, rimMaterial);
  addStripe(boardFrame, 0.035, 1.08, 0.94, 0.54, rimMaterial);
  boardFrame.rotation.x = Math.PI / 2;
  boardFrame.position.set(0, 2.94, -6.325);
  group.add(boardFrame);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.024, 10, 32), rimMaterial);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 3.05, HOOP_Z);
  rim.castShadow = true;
  group.add(rim);

  const netMaterial = new THREE.LineBasicMaterial({
    color: 0xaeb8b8,
    transparent: true,
    opacity: 0.55,
  });
  const netVertices: number[] = [];
  for (let index = 0; index < 10; index += 1) {
    const angle = (index / 10) * Math.PI * 2;
    netVertices.push(
      Math.cos(angle) * 0.22,
      3.03,
      HOOP_Z + Math.sin(angle) * 0.22,
      Math.cos(angle) * 0.13,
      2.68,
      HOOP_Z + Math.sin(angle) * 0.13,
    );
  }
  const netGeometry = new THREE.BufferGeometry();
  netGeometry.setAttribute("position", new THREE.Float32BufferAttribute(netVertices, 3));
  group.add(new THREE.LineSegments(netGeometry, netMaterial));

  return group;
};

const createLamp = (): THREE.Group => {
  const group = new THREE.Group();
  const poleMaterial = new THREE.MeshStandardMaterial({
    color: 0x172027,
    roughness: 0.58,
    metalness: 0.72,
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 8.2, 12), poleMaterial);
  pole.position.y = 4.1;
  pole.castShadow = true;
  group.add(pole);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.42), poleMaterial);
  head.position.set(0.25, 8.13, 0);
  head.rotation.z = -0.08;
  head.castShadow = true;
  group.add(head);

  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.26),
    new THREE.MeshBasicMaterial({ color: 0xffd195, side: THREE.DoubleSide }),
  );
  panel.position.set(0.25, 8.03, 0);
  panel.rotation.x = Math.PI / 2;
  group.add(panel);

  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(5.2, 8, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffc47a,
      transparent: true,
      opacity: 0.028,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  cone.position.set(0.25, 4.05, 0);
  group.add(cone);

  group.position.set(-6.25, 0, 3.35);
  return group;
};

const createBackdrop = (): THREE.Group => {
  const group = new THREE.Group();
  const fenceMaterial = new THREE.LineBasicMaterial({
    color: 0x28505c,
    transparent: true,
    opacity: 0.17,
  });
  const vertices: number[] = [];
  for (let x = -10; x <= 10; x += 1.25) {
    vertices.push(x, 0.15, -9.1, x, 2.8, -9.1);
    vertices.push(x, 0.2, -9.1, x + 2.5, 2.8, -9.1);
    vertices.push(x, 2.8, -9.1, x + 2.5, 0.2, -9.1);
  }
  vertices.push(-10, 0.2, -9.1, 10, 0.2, -9.1, -10, 2.8, -9.1, 10, 2.8, -9.1);
  const fenceGeometry = new THREE.BufferGeometry();
  fenceGeometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  group.add(new THREE.LineSegments(fenceGeometry, fenceMaterial));

  const skyline = new THREE.Group();
  const heights = [1.2, 2.2, 1.55, 2.7, 1.3, 3.1, 1.75, 2.35, 1.1, 2.5, 1.45];
  const material = new THREE.MeshBasicMaterial({ color: 0x07131d });
  heights.forEach((height, index) => {
    const building = new THREE.Mesh(new THREE.BoxGeometry(1.5, height, 1.2), material);
    building.position.set(-8 + index * 1.65, height / 2 - 0.05, -14.5 - (index % 2) * 0.6);
    skyline.add(building);
  });
  group.add(skyline);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 3.8),
    new THREE.MeshBasicMaterial({
      color: 0x0a2130,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    }),
  );
  glow.position.set(0, 1.45, -15.2);
  group.add(glow);
  return group;
};

export const populateCourt = (scene: THREE.Scene): void => {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 70),
    new THREE.MeshStandardMaterial({ color: 0x020607, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.075;
  ground.receiveShadow = true;
  scene.add(ground);

  const surface = new THREE.Mesh(
    new THREE.BoxGeometry(COURT_WIDTH, 0.12, HALF_COURT_Z - BASELINE_Z),
    new THREE.MeshStandardMaterial({ color: 0x174b38, roughness: 0.9, metalness: 0.02 }),
  );
  surface.position.set(0, -0.06, 0.2);
  surface.receiveShadow = true;
  scene.add(surface, createCourtLines(), createHoop(), createLamp(), createBackdrop());

  const skyFill = new THREE.HemisphereLight(0x34516d, 0x07100e, 0.55);
  scene.add(skyFill);

  const lamp = new THREE.SpotLight(0xffc785, 1450, 19, 0.48, 0.72, 2);
  lamp.position.set(-6, 7.95, 3.35);
  lamp.target.position.set(-0.4, 0.15, 0.8);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.bias = -0.00018;
  lamp.shadow.radius = 5;
  scene.add(lamp, lamp.target);

  const rimLight = new THREE.DirectionalLight(0x527da0, 0.62);
  rimLight.position.set(5, 7, 8);
  scene.add(rimLight);
};
