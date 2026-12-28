// 全局世界坐标契约：所有区块共享这套尺寸与落点，避免模块之间相互遮挡或悬空。
export const WORLD = {
  half: 60,
  minX: -60,
  maxX: 60,
  minZ: -60,
  maxZ: 60,
  seaY: -1.8,
  seabedY: -16.2,
  bottomY: -23,
  quayY: 0,
};

// 陆地块：后方主山体（T0~T4 层叠台地）+ 左前方伸入海面的 L 形码头臂。
export const LAND = {
  // 主陆地 x∈[-60,32], z∈[-60,8]
  mainMinX: -60,
  mainMaxX: 32,
  mainMinZ: -60,
  mainMaxZ: 8,
  // 前伸码头臂 x∈[-60,-34], z∈[8,60]
  armMinX: -60,
  armMaxX: -34,
  armMinZ: 8,
  armMaxZ: 60,
};

// 层叠台地：每层从底座底部一直砌到 y，形成完整的微缩山体剖面。
export const TERRACES = [
  { id: 'T0', y: 0.0, minX: -60, maxX: 32, minZ: -25, maxZ: 8 },
  { id: 'T1', y: 4.2, minX: -60, maxX: 32, minZ: -35, maxZ: -25 },
  { id: 'T2', y: 8.8, minX: -60, maxX: 32, minZ: -44, maxZ: -35 },
  { id: 'T3', y: 13.8, minX: -60, maxX: 32, minZ: -52, maxZ: -44 },
  { id: 'T4', y: 19.5, minX: -60, maxX: 32, minZ: -60, maxZ: -52 },
];

// 水域：前方港池 + 右侧水道，两者连通。
export const WATER = {
  basin: { minX: -34, maxX: 60, minZ: 8, maxZ: 60 },
  channel: { minX: 32, maxX: 60, minZ: -60, maxZ: 8 },
};

export const FERRY = {
  x: -2.0,
  z: 13.4,
  length: 34,
  beam: 8.2,
  draft: 2.0,
  deckY: 1.15,
  cabinTopY: 5.3,
  roofTopY: 8.2,
  dockEdgeZ: 8.0,
  gangwayX: -13.4,
};

export const BOATS = [
  { x: 37.6, z: -8.0, length: 11.5, beam: 4.0, heading: -1 },
  { x: 38.0, z: -23.5, length: 10.5, beam: 3.8, heading: -1 },
];

// 日都港フェリー待合所：外观壳体与室内陈设共用同一组开洞坐标。
export const WAITING = {
  minX: -21.0,
  maxX: -1.0,
  minZ: -12.5,
  maxZ: -0.5,
  frontZ: -0.5,
  backZ: -12.5,
  leftX: -21.0,
  rightX: -1.0,
  floorY: 0.2,
  ceilingY: 3.7,
  eaveY: 4.35,
  ridgeY: 6.7,
  // 正面落地窗（两段）与半开玻璃门
  windows: [
    { x0: -20.2, x1: -13.8, y0: 1.0, y1: 3.25 },
    { x0: -12.6, x1: -6.4, y0: 1.0, y1: 3.25 },
  ],
  door: { x0: -5.25, x1: -2.65, y0: 0.2, y1: 3.3 },
  sideWindow: { z0: -10.2, z1: -3.4, y0: 1.0, y1: 3.25 },
  sign: { x: -11.0, y: 4.75, z: 0.05, w: 15.5, h: 1.25 },
  vending: { x: -2.05, z: 0.25 },
  interior: { minX: -20.5, maxX: -1.5, minZ: -12.0, maxZ: -1.1 },
};

// 洋食コフネ：街角西餐厅。正面朝 +z，位于坡道入口右侧。
export const RESTAURANT = {
  minX: 10.0,
  maxX: 25.0,
  minZ: -23.0,
  maxZ: -12.0,
  frontZ: -12.0,
  backZ: -23.0,
  leftX: 10.0,
  rightX: 25.0,
  floorY: 0.2,
  ceilingY: 3.8,
  eaveY: 4.25,
  ridgeY: 7.3,
  window: { x0: 11.4, x1: 18.7, y0: 0.95, y1: 3.15 },
  door: { x0: 20.6, x1: 23.3, y0: 0.2, y1: 3.05 },
  sideWindow: { z0: -19.2, z1: -14.2, y0: 1.1, y1: 3.1 },
  porch: { x0: 9.6, x1: 25.4, z0: -12.0, z1: -10.05, y: 3.45 },
  awning: { x0: 11.0, x1: 19.1, y: 3.42, z0: -11.95, z1: -9.95, drop: 0.55 },
  bicycle: { x: 11.9, z: -11.15, rotY: 0.12 },
  chalkboard: { x: 21.2, z: -9.55, rotY: -0.32 },
  interior: { minX: 10.35, maxX: 24.65, minZ: -22.7, maxZ: -12.25 },
};

// 山顶神社：位于最高台地 T4 的树荫间。
export const SHRINE = {
  x: -7.0,
  z: -56.2,
  y: 19.5,
  toriiZ: -53.0,
  toriiW: 7.4,
  toriiH: 7.6,
  stairsTopZ: -52.0,
};

// 码头边缘系船柱、灯柱的大致站位（码头区可在这些站位附近微调）。
export const QUAY_EDGE = {
  frontZ: 8.0,
  rightX: 32.0,
  bollardZ: 6.9,
  bollards: [-28.5, -19.0, -8.0, 3.5, 12.5, 21.5, 28.5],
  rightBollardsZ: [-5.0, -16.0, -28.0, -40.0],
  lamps: [-30.5, -1.0, 20.0, 31.0],
};

// 防波堤：从码头臂内侧向东伸出的一段短堤，堤端立红白小灯塔。
export const BREAKWATER = {
  minX: -34,
  maxX: -18.5,
  centerZ: 52.0,
  width: 4.4,
  topY: 1.1,
  lighthouse: { x: -16.9, z: 52.0, radius: 1.65, height: 12.5 },
  tetrapods: { minX: -15.5, maxX: -4.5, minZ: 49.0, maxZ: 58.0 },
};

export const ANOMALY = {
  // 违背日照方向的修长人影落点（码头开阔水泥地，舷梯与系船柱之间）
  shadow: { x: 2.0, z: 3.0, rotY: 0.46, length: 10.5 },
  // 水下礁石暗影中的异样轮廓与白沙上的白色贝壳发饰
  reef: { x: -29.2, y: -15.3, z: 43.5 },
  shell: { x: -25.6, y: -15.75, z: 41.2 },
};

// 明面人物痕迹的固定落点。
export const TRACES = {
  bag: { x: -7.4, z: 5.1, rotY: 0.45 },
  phone: { x: -6.15, z: 5.55, rotY: -0.35 },
  sandals: { x: -30.2, z: 10.2, rotY: 0.1 },
  strawHat: { x: -28.45, z: 10.75, rotY: 0.7 },
  bicycle: RESTAURANT.bicycle,
};

export const CAMERA = {
  fov: 40,
  near: 0.5,
  far: 900,
  start: { x: 126, y: 103, z: 238 },
  target: { x: -9, y: 9, z: -12 },
  minDistance: 3.5,
  maxDistance: 340,
  minPolar: 0.22,
  maxPolar: 1.53,
};

export const SUN = {
  position: [-58, 92, 56],
  target: [0, 0, -10],
  color: 0xfff7ea,
};

// 取景预设：供无头浏览器截图与手动调试使用，不属于页面 UI。
export const VIEW_PRESETS = {
  hero: { pos: [126, 103, 238], target: [-8, 12, -12], fov: 37.2 },
  front: { pos: [0, 60, 228], target: [0, 22, -16], fov: 36 },
  harbor: { pos: [52, 26, 68], target: [-4, 2.5, 0], fov: 35 },
  top: { pos: [2, 240, 60], target: [-2, 0, -8], fov: 40 },
  back: { pos: [-88, 62, -98], target: [-2, 8, -6], fov: 35 },
  left: { pos: [-112, 44, 64], target: [0, 6, -8], fov: 35 },
  town: { pos: [34, 36, 22], target: [-2, 11, -35], fov: 36 },
  shrine: { pos: [8, 38, -26], target: [-7, 23.5, -55], fov: 36 },
  restaurant: { pos: [25.5, 5.2, 1.5], target: [16.5, 2.0, -15.5], fov: 38 },
  waiting: { pos: [2.5, 5.4, 8.0], target: [-12.5, 2.2, -7.0], fov: 38 },
  ferry: { pos: [15, 8.2, 34], target: [-2, 3.0, 12.5], fov: 36 },
  cabin: { pos: [-2.2, 3.3, 14.4], target: [-9.5, 2.3, 12.3], fov: 52 },
  wheelhouse: { pos: [10.5, 7.1, 15.5], target: [8.0, 6.1, 12.2], fov: 50 },
  underwater: { pos: [4, -4.5, 52], target: [-18, -10.5, 32], fov: 38 },
  closeup: { pos: [16, 9, 20], target: [2, 1.2, 3.0], fov: 38 },
  low: { pos: [58, 10, 64], target: [-2, 5.5, -10], fov: 40 },
};

export const ISLAND_TITLE = '盛夏離島・日都ヶ島';
