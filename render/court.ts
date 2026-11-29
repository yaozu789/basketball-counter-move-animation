import * as THREE from "three";

const COURT_WIDTH = 15.2;
const BASELINE_Z = -6.8;
const HALF_COURT_Z = 7.2;
const HOOP_Z = -5.72;
const RIM_TUBE_RADIUS = 0.0079375;
const RIM_INNER_RADIUS = 0.2286;
const RIM_MAJOR_RADIUS = RIM_INNER_RADIUS + RIM_TUBE_RADIUS;
const RIM_TOP_Y = 3.048;
const RIM_CENTER_Y = RIM_TOP_Y - RIM_TUBE_RADIUS;
const BACKBOARD_OFFSET = 0.381;
const BACKBOARD_Z = HOOP_Z - BACKBOARD_OFFSET;
const BACKBOARD_W = 1.83;
const BACKBOARD_H = 1.07;
const BACKBOARD_BOTTOM_Y = 2.743;
const BACKBOARD_Y = BACKBOARD_BOTTOM_Y + BACKBOARD_H / 2;
const BACKBOARD_FRONT_Z = BACKBOARD_Z - 0.001;
const LINE_Y = 0.023;
const LEFT_CORNER_LAMP: readonly [number, number, number] = [-8.45, 0.5, 0.71];
const LAMP_HOUSING_OFFSET: readonly [number, number, number] = [0.58, 6.62, 0];
const LAMP_PANEL_OFFSET: readonly [number, number, number] = [0.58, 6.505, 0];
const LAMP_PANEL_HALF_W = 0.325;
const LAMP_PANEL_HALF_D = 0.17;
const LAMP_PANEL_CORNER_OFFSETS: readonly (readonly [number, number, number])[] = [
  [0.58 + LAMP_PANEL_HALF_W, 6.505, LAMP_PANEL_HALF_D],
  [0.58 + LAMP_PANEL_HALF_W, 6.505, -LAMP_PANEL_HALF_D],
  [0.58 - LAMP_PANEL_HALF_W, 6.505, LAMP_PANEL_HALF_D],
  [0.58 - LAMP_PANEL_HALF_W, 6.505, -LAMP_PANEL_HALF_D],
];
const LAMP_UPPER_POST_OFFSET: readonly [number, number, number] = [0, 5.8, 0];
const LAMP_POLE_SAMPLE_BASE_Y = 0.55;
const LAMP_POLE_SAMPLE_TOP_Y = 6.65;
const LAMP_POLE_SAMPLE_STEP_Y = 0.45;
const lampPartWorld = (
  x: number,
  z: number,
  height: number,
  offset: readonly [number, number, number],
): readonly [number, number, number] => [x + offset[0], offset[1] * height, z + offset[2]];
export const LEFT_CORNER_LAMP_PANEL_WORLD = lampPartWorld(...LEFT_CORNER_LAMP, LAMP_PANEL_OFFSET);
export const LEFT_CORNER_LAMP_UPPER_POST_WORLD = lampPartWorld(
  ...LEFT_CORNER_LAMP,
  LAMP_UPPER_POST_OFFSET,
);
export const LEFT_CORNER_LAMP_HEAD_WORLD = LEFT_CORNER_LAMP_PANEL_WORLD;
export const LEFT_CORNER_LAMP_PANEL_CORNERS = LAMP_PANEL_CORNER_OFFSETS.map((offset) =>
  lampPartWorld(...LEFT_CORNER_LAMP, offset),
);
export const LEFT_CORNER_LAMP_POST_SAMPLES = Array.from(
  {
    length:
      Math.floor((LAMP_POLE_SAMPLE_TOP_Y - LAMP_POLE_SAMPLE_BASE_Y) / LAMP_POLE_SAMPLE_STEP_Y) + 1,
  },
  (_, index) =>
    lampPartWorld(...LEFT_CORNER_LAMP, [
      0,
      LAMP_POLE_SAMPLE_BASE_Y + index * LAMP_POLE_SAMPLE_STEP_Y,
      0,
    ]),
);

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

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.52, 12), metal);
  pole.position.set(0, 1.76, -7.22);
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.96), metal);
  arm.position.set(0, BACKBOARD_Y + 0.04, BACKBOARD_Z - 0.34);
  arm.castShadow = true;
  group.add(arm);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(BACKBOARD_W, BACKBOARD_H, 0.05),
    boardMaterial,
  );
  board.position.set(0, BACKBOARD_Y, BACKBOARD_Z - 0.026);
  board.castShadow = true;
  group.add(board);

  const frameOutline = new THREE.Group();
  const frameThickness = 0.035;
  const frameDepth = 0.018;
  const frameMaterial = rimMaterial;
  const topY = BACKBOARD_BOTTOM_Y + BACKBOARD_H;
  const leftX = -BACKBOARD_W / 2;
  const rightX = BACKBOARD_W / 2;
  const addBoardBar = (
    width: number,
    height: number,
    x: number,
    y: number,
    depth: number,
  ): void => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), frameMaterial);
    bar.position.set(x, y, BACKBOARD_FRONT_Z);
    frameOutline.add(bar);
  };
  addBoardBar(BACKBOARD_W, frameThickness, 0, topY - frameThickness / 2, frameDepth);
  addBoardBar(BACKBOARD_W, frameThickness, 0, BACKBOARD_BOTTOM_Y + frameThickness / 2, frameDepth);
  addBoardBar(
    frameThickness,
    BACKBOARD_H - frameThickness * 2,
    leftX + frameThickness / 2,
    BACKBOARD_BOTTOM_Y + BACKBOARD_H / 2,
    frameDepth,
  );
  addBoardBar(
    frameThickness,
    BACKBOARD_H - frameThickness * 2,
    rightX - frameThickness / 2,
    BACKBOARD_BOTTOM_Y + BACKBOARD_H / 2,
    frameDepth,
  );
  group.add(frameOutline);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(RIM_MAJOR_RADIUS, RIM_TUBE_RADIUS, 10, 32),
    rimMaterial,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, RIM_CENTER_Y, HOOP_Z);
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
      Math.cos(angle) * RIM_INNER_RADIUS,
      RIM_CENTER_Y - 0.02,
      HOOP_Z + Math.sin(angle) * RIM_INNER_RADIUS,
      Math.cos(angle) * (RIM_INNER_RADIUS - 0.1),
      RIM_CENTER_Y - 0.38,
      HOOP_Z + Math.sin(angle) * (RIM_INNER_RADIUS - 0.1),
    );
  }
  const netGeometry = new THREE.BufferGeometry();
  netGeometry.setAttribute("position", new THREE.Float32BufferAttribute(netVertices, 3));
  group.add(new THREE.LineSegments(netGeometry, netMaterial));

  return group;
};

const createLamp = (x = -7.2, z = 2.7, height = 1): THREE.Group => {
  const group = new THREE.Group();
  const poleMaterial = new THREE.MeshStandardMaterial({
    color: 0x3b4c52,
    roughness: 0.58,
    metalness: 0.72,
    emissive: 0x102027,
    emissiveIntensity: 0.35,
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.13, 6.8, 12), poleMaterial);
  pole.position.y = 3.4;
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.1, 0.1), poleMaterial);
  arm.position.set(0.31, 6.72, 0);
  arm.castShadow = true;
  group.add(arm);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.2, 0.5), poleMaterial);
  head.position.set(...LAMP_HOUSING_OFFSET);
  head.rotation.z = -0.08;
  head.castShadow = true;
  group.add(head);

  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.65, 0.34),
    new THREE.MeshBasicMaterial({
      color: 0xffdfa4,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  panel.position.set(...LAMP_PANEL_OFFSET);
  panel.rotation.x = Math.PI / 2;
  group.add(panel);

  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(4.8, 6.45, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffc47a,
      transparent: true,
      opacity: 0.036,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  cone.position.set(0.58, 3.23, 0);
  group.add(cone);

  group.position.set(x, 0, z);
  group.scale.y = height;
  return group;
};

const addFenceRun = (
  vertices: number[],
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): readonly [number, number, number][] => {
  const height = 3.1;
  const length = Math.hypot(toX - fromX, toZ - fromZ);
  const cells = Math.ceil(length / 1.05);
  const stepX = (toX - fromX) / cells;
  const stepZ = (toZ - fromZ) / cells;
  const posts: [number, number, number][] = [];

  vertices.push(fromX, 0.12, fromZ, toX, 0.12, toZ);
  vertices.push(fromX, height, fromZ, toX, height, toZ);
  vertices.push(fromX, height / 2, fromZ, toX, height / 2, toZ);
  for (let index = 0; index < cells; index += 1) {
    const x = fromX + stepX * index;
    const z = fromZ + stepZ * index;
    const nextX = x + stepX;
    const nextZ = z + stepZ;
    vertices.push(x, 0.16, z, nextX, height - 0.04, nextZ);
    vertices.push(x, height - 0.04, z, nextX, 0.16, nextZ);
    if (index % 4 === 0) posts.push([x, height / 2, z]);
  }
  posts.push([toX, height / 2, toZ]);
  return posts;
};

const createFence = (): THREE.Group => {
  const group = new THREE.Group();
  const fenceMaterial = new THREE.LineBasicMaterial({
    color: 0x6f9291,
    transparent: true,
    opacity: 0.42,
  });
  const vertices: number[] = [];
  const posts = [
    ...addFenceRun(vertices, -10.2, -8.8, 10.2, -8.8),
    ...addFenceRun(vertices, -10.2, -8.8, -10.2, 8.7),
    ...addFenceRun(vertices, 10.2, -8.8, 10.2, 8.7),
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  group.add(new THREE.LineSegments(geometry, fenceMaterial));

  const postGeometry = new THREE.CylinderGeometry(0.055, 0.07, 3.2, 6);
  const postMaterial = new THREE.MeshBasicMaterial({ color: 0x385158 });
  for (const [x, y, z] of posts) {
    const post = new THREE.Mesh(postGeometry, postMaterial);
    post.position.set(x, y, z);
    group.add(post);
  }
  return group;
};

const createTree = (x: number, z: number, height: number, tint: number): THREE.Group => {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.2, height * 0.52, 6),
    new THREE.MeshBasicMaterial({ color: 0x172018 }),
  );
  trunk.position.y = height * 0.26;
  group.add(trunk);

  const crownMaterial = new THREE.MeshBasicMaterial({ color: tint });
  const crownA = new THREE.Mesh(new THREE.IcosahedronGeometry(height * 0.24, 0), crownMaterial);
  crownA.scale.set(1.1, 1.35, 1);
  crownA.position.set(-0.2, height * 0.68, 0);
  const crownB = new THREE.Mesh(new THREE.IcosahedronGeometry(height * 0.2, 0), crownMaterial);
  crownB.scale.set(1, 1.25, 1);
  crownB.position.set(0.38, height * 0.77, 0.08);
  group.add(crownA, crownB);
  group.position.set(x, 0, z);
  return group;
};

const createBench = (): THREE.Group => {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x4c3422, roughness: 0.9 });
  const metal = new THREE.MeshStandardMaterial({
    color: 0x27343a,
    roughness: 0.65,
    metalness: 0.55,
  });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.12, 0.48), wood);
  seat.position.y = 0.55;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.5, 0.1), wood);
  back.position.set(0, 0.91, -0.23);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.42), metal);
  leftLeg.position.set(-0.78, 0.28, 0);
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.78;
  group.add(seat, back, leftLeg, rightLeg);
  group.position.set(4.5, 0, -8.05);
  return group;
};

const createGrass = (): THREE.InstancedMesh => {
  const geometry = new THREE.ConeGeometry(0.075, 0.34, 3);
  const material = new THREE.MeshBasicMaterial({ color: 0x173c24 });
  const grass = new THREE.InstancedMesh(geometry, material, 64);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler();
  for (let index = 0; index < 64; index += 1) {
    const angle = index * 2.399963;
    const radius = 9.1 + (index % 8) * 0.72;
    position.set(Math.cos(angle) * radius, 0.12, Math.sin(angle) * radius);
    rotation.setFromEuler(euler.set(0, angle, (index % 3) * 0.08 - 0.08));
    const size = 0.72 + (index % 5) * 0.08;
    scale.set(size, size, size);
    matrix.compose(position, rotation, scale);
    grass.setMatrixAt(index, matrix);
  }
  return grass;
};

const createBackdrop = (): THREE.Group => {
  const group = new THREE.Group();
  group.add(createFence(), createGrass());
  group.add(
    createTree(-12.4, -6.4, 4.1, 0x0a2418),
    createTree(-11.8, 4.5, 4.6, 0x0b2a1a),
    createTree(8.6, -11.6, 4.8, 0x0a2218),
    createTree(1.8, -13.2, 5.3, 0x0b291b),
    createBench(),
  );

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

export const regulationHoopMetrics = {
  rimInnerRadiusM: RIM_INNER_RADIUS,
  rimTubeRadiusM: RIM_TUBE_RADIUS,
  rimMajorRadiusM: RIM_MAJOR_RADIUS,
  rimTopSurfaceM: RIM_TOP_Y,
  rimCenterYm: RIM_CENTER_Y,
  backboardFrontZm: BACKBOARD_FRONT_Z,
  backboardBottomM: BACKBOARD_BOTTOM_Y,
  backboardTopM: BACKBOARD_BOTTOM_Y + BACKBOARD_H,
} as const;

export const populateCourt = (scene: THREE.Scene): void => {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 70),
    new THREE.MeshStandardMaterial({ color: 0x07170d, roughness: 1 }),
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
  scene.add(
    surface,
    createCourtLines(),
    createHoop(),
    createLamp(),
    createLamp(...LEFT_CORNER_LAMP),
    createBackdrop(),
  );

  const skyFill = new THREE.HemisphereLight(0x34516d, 0x07100e, 0.55);
  scene.add(skyFill);

  const lamp = new THREE.SpotLight(0xffc785, 1450, 19, 0.48, 0.72, 2);
  lamp.position.set(-6.62, 6.5, 2.7);
  lamp.target.position.set(-0.4, 0.15, 0.8);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.bias = -0.00018;
  lamp.shadow.radius = 5;
  scene.add(lamp, lamp.target);

  const rimLamp = new THREE.SpotLight(0xffd7a0, 1100, 17, 0.4, 0.76, 2);
  rimLamp.position.set(-7.87, 4.62, 0.5);
  rimLamp.target.position.set(0, RIM_CENTER_Y, HOOP_Z);
  scene.add(rimLamp, rimLamp.target);

  const cornerLamp = new THREE.SpotLight(0xffc48a, 920, 16, 0.52, 0.75, 2);
  cornerLamp.position.set(...LEFT_CORNER_LAMP_PANEL_WORLD);
  cornerLamp.target.position.set(-2.4, 0.16, -1.8);
  cornerLamp.castShadow = true;
  cornerLamp.shadow.mapSize.set(512, 512);
  cornerLamp.shadow.bias = -0.00016;
  scene.add(cornerLamp, cornerLamp.target);

  const rimLight = new THREE.DirectionalLight(0x527da0, 0.62);
  rimLight.position.set(5, 7, 8);
  scene.add(rimLight);
};
