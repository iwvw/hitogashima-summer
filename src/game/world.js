// 第一人称漫游的世界数据：地面高度、碰撞体、区域名与可调查点。
// 只依赖共享坐标契约与各区块导出的静态布局数组，不创建任何网格或 DOM。
import {
  WORLD, LAND, TERRACES, WATER, WAITING, RESTAURANT, SHRINE, QUAY_EDGE, BREAKWATER, FERRY,
} from '../core/constants.js';
import { FLIGHTS, STAIR_PLANTERS, STAIR_LANTERNS } from '../blocks/town-stairs.js';
import { HOUSES } from '../blocks/town-houses.js';
import { TREES } from '../blocks/town-nature.js';

export const PLAYER_RADIUS = 0.34;
export const STEP_UP = 0.5;
export const STEP_DOWN = 0.62;
export const AIR_STEP = 0.22;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inRect = (x, z, x0, x1, z0, z1) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

// ---------------------------------------------------------------------------
// 地面高度（单位：米）。返回 null 表示水域或底座之外，不可行走。
// ---------------------------------------------------------------------------
export function sampleGround(x, z) {
  // 待合所室内与门前石平台
  if (inRect(x, z, WAITING.interior.minX, WAITING.interior.maxX, WAITING.interior.minZ, WAITING.interior.maxZ)) return WAITING.floorY;
  if (inRect(x, z, -5.0, -3.3, WAITING.interior.maxZ, -0.3)) return WAITING.floorY; // 门洞
  if (inRect(x, z, -5.8, -2.1, -0.45, 0.95)) return 0.2; // 门外石平台
  if (inRect(x, z, -5.8, -2.1, 0.95, 1.45)) return 0.1; // 石平台下级台阶

  // 洋食コフネ室内与入口门洞
  if (inRect(x, z, RESTAURANT.interior.minX, RESTAURANT.interior.maxX, RESTAURANT.interior.minZ, RESTAURANT.interior.maxZ)) return RESTAURANT.floorY;
  if (inRect(x, z, 21.95, 23.3, RESTAURANT.interior.maxZ, -11.9)) return RESTAURANT.floorY;

  // 防波堤堤顶
  if (inRect(x, z, BREAKWATER.minX, -18.4, 49.8, 54.3)) return BREAKWATER.topY;

  // 左前码头臂
  if (x >= LAND.armMinX && x <= LAND.armMaxX && z >= LAND.armMinZ && z <= LAND.armMaxZ) return 0;

  // 主陆地：石阶坡道优先于台地平面
  if (x >= LAND.mainMinX && x <= LAND.mainMaxX && z >= LAND.mainMinZ && z <= LAND.mainMaxZ) {
    for (const f of FLIGHTS) {
      if (x >= f.x0 - 0.04 && x <= f.x1 + 0.04 && z >= f.zTop - 0.02 && z <= f.zBot + 0.02) {
        const t = clamp((f.zBot - z) / (f.zBot - f.zTop), 0, 1);
        return f.y0 + (f.y1 - f.y0) * t;
      }
    }
    for (const t of TERRACES) {
      if (z >= t.minZ && z <= t.maxZ) return t.y;
    }
  }
  return null;
}

export function isWater(x, z) {
  return (
    inRect(x, z, WATER.basin.minX, WATER.basin.maxX, WATER.basin.minZ, WATER.basin.maxZ) ||
    inRect(x, z, WATER.channel.minX, WATER.channel.maxX, WATER.channel.minZ, WATER.channel.maxZ)
  );
}

// ---------------------------------------------------------------------------
// 碰撞体：AABB 与圆柱（2D 平面碰撞，足够用于步行）
// ---------------------------------------------------------------------------
export const BOX_COLLIDERS = [];
export const CIRCLE_COLLIDERS = [];

function addBox(minX, maxX, minZ, maxZ, tag = '') {
  BOX_COLLIDERS.push({ minX, maxX, minZ, maxZ, tag });
}
function addCircle(x, z, r, tag = '') {
  CIRCLE_COLLIDERS.push({ x, z, r, tag });
}
function addSegment(x0, z0, x1, z1, r, n, tag = '') {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    addCircle(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, r, tag);
  }
}

// 民居
for (const h of HOUSES) {
  const pad = 0.24;
  addBox(h.x - h.w / 2 - pad, h.x + h.w / 2 + pad, h.z - h.d / 2 - pad, h.z + h.d / 2 + pad, 'house:' + h.id);
}

// 大树主干
for (const t of TREES) addCircle(t.x, t.z, 0.55, 'tree');

// 石阶花坛与石灯笼
for (const p of STAIR_PLANTERS) addBox(p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2, 'planter');
for (const l of STAIR_LANTERNS) addCircle(l.x, l.z, 0.34, 'lantern');

// 待合所外壳（门洞 x -5.0..-3.36 可通行，左侧门扇向内旋开 70°）
addBox(-21.35, -5.0, -0.8, -0.4, 'waiting-front-left');
addBox(-3.36, -0.65, -0.8, -0.4, 'waiting-front-right');
addBox(-21.35, -20.65, -12.85, -0.4, 'waiting-left');
addBox(-1.35, -0.65, -12.85, -0.4, 'waiting-right');
addBox(-21.35, -0.65, -12.85, -12.25, 'waiting-back');
// 待合所室外自販機
addBox(-2.62, -1.18, -0.28, 0.62, 'vending');
// 待合所内部：长椅、茶几、售票柜台、书架、纸箱、行李架、风扇、伞桶
addBox(-20.6, -19.4, -7.55, -4.75, 'waiting-bench-left');
addBox(-12.45, -9.55, -4.9, -2.65, 'waiting-bench-window');
addBox(-7.6, -5.3, -9.05, -8.05, 'waiting-bench-back');
addBox(-17.85, -13.1, -12.15, -11.15, 'waiting-ticket');
addBox(-7.2, -5.5, -12.15, -11.55, 'waiting-bookshelf');
addBox(-20.35, -18.6, -12.15, -11.0, 'waiting-boxes');
addBox(-20.45, -19.6, -3.85, -2.15, 'waiting-luggage');
addCircle(-5.6, -5.4, 0.42, 'waiting-fan');
addCircle(-4.62, -1.74, 0.34, 'waiting-umbrella');
addSegment(-5.13, -0.63, -4.726, -1.739, 0.07, 5, 'waiting-door-leaf');

// 洋食コフネ外壳（入口 x 21.95..23.3，已向内完全打开的门扇作为细碰撞体）
addBox(9.6, 21.95, -12.35, -11.85, 'rest-front-left');
addBox(23.3, 25.35, -12.35, -11.85, 'rest-front-right');
addBox(9.6, 10.3, -23.4, -11.85, 'rest-left');
addBox(24.7, 25.4, -23.4, -11.85, 'rest-right');
addBox(9.6, 25.4, -23.4, -22.7, 'rest-back');
// 入口右侧向内打开的门扇：合页 (23.3,-12.12)，openAng=-1.56
{
  const hingeX = 23.3, hingeZ = -12.12, ang = -1.45, len = 1.33;
  const tipX = hingeX - len * Math.cos(ang);
  const tipZ = hingeZ + len * Math.sin(ang);
  addSegment(hingeX, hingeZ, tipX, tipZ, 0.07, 5, 'rest-door-leaf');
}
// 洋食コフネ室内：卡座、桌子、吧台与出餐口
addBox(10.2, 13.3, -16.0, -13.4, 'rest-booth-a');
addBox(14.35, 17.15, -16.85, -13.4, 'rest-booth-b');
addBox(10.2, 13.3, -19.8, -17.3, 'rest-booth-c');
addBox(17.95, 20.25, -17.45, -16.45, 'rest-table-d');
addBox(22.65, 24.25, -15.95, -13.55, 'rest-table-e');
addBox(18.55, 24.5, -22.7, -19.05, 'rest-bar');
addCircle(10.95, -12.9, 0.42, 'rest-plant');
addCircle(23.65, -12.95, 0.28, 'rest-menu-stand');
// 洋食コフネ室外脚踏车与黑板立牌
addCircle(RESTAURANT.bicycle.x, RESTAURANT.bicycle.z, 0.78, 'bicycle');
addCircle(RESTAURANT.chalkboard.x, RESTAURANT.chalkboard.z, 0.42, 'chalkboard');

// 神社：鸟居柱、狛犬、本殿与玉垣
addCircle(SHRINE.x - 2.6, SHRINE.toriiZ, 0.42, 'torii');
addCircle(SHRINE.x + 2.6, SHRINE.toriiZ, 0.42, 'torii');
addCircle(-10.95, -52.86, 0.46, 'komainu');
addCircle(-3.05, -52.86, 0.46, 'komainu');
addBox(-10.8, -3.2, -59.75, -54.85, 'shrine-hall');
addBox(-12.0, -9.0, -54.0, -53.6, 'fence-front-l');
addBox(-5.0, -2.0, -54.0, -53.6, 'fence-front-r');
addBox(-12.0, -11.6, -59.3, -53.6, 'fence-left');
addBox(-2.4, -2.0, -59.3, -53.6, 'fence-right');
addBox(-12.0, -2.0, -59.55, -59.15, 'fence-back');

// 码头系船柱、灯柱、告示栏等
for (const bx of QUAY_EDGE.bollards) addCircle(bx, QUAY_EDGE.bollardZ, 0.24, 'bollard');
for (const bz of [-5.0, -16.0, -24.3]) addCircle(31.2, bz, 0.24, 'bollard');
for (const [lx, lz] of [[-30.3, 6.0], [-1.0, 6.0], [20.0, 6.0], [29.7, 6.0], [30.65, -11.0], [-35.35, 21.0]]) {
  addCircle(lx, lz, 0.24, 'lamp');
}
addBox(7.35, 9.85, -1.4, -0.6, 'notice-board');
addCircle(-15.9, 5.25, 0.48, 'standing-sign');
addCircle(25.5, 6.2, 0.26, 'warning-sign');
addCircle(-7.4, 5.1, 0.42, 'travel-bag');

// 码头臂：鱼箱堆、网架、绞盘、吊杆、倒扣舢板、渔协作业角与轻卡
for (const [cx, cz, r] of [
  [-51.7, 17.5, 1.0], [-52.3, 22.6, 1.0], [-52.0, 28.2, 1.05], [-50.4, 35.6, 1.05], [-47.6, 39.4, 1.1],
  [-51.3, 23.4, 0.6], [-46.15, 38.65, 0.75], [-44.4, 34.7, 0.75], [-45.7, 26.3, 0.75],
  [2.0, -7.2, 0.95], [3.25, -9.55, 0.95], [-17.2, -13.9, 0.95], [-14.6, -14.3, 0.95],
]) addCircle(cx, cz, r, 'crates');
addBox(-47.95, -41.85, 19.55, 20.45, 'net-rack');
addCircle(-45.0, 24.6, 0.95, 'winch');
addCircle(-42.2, 26.8, 0.85, 'crane');
addBox(-39.35, -34.6, 29.95, 31.85, 'overturned-boat');
addBox(-56.3, -43.9, 45.1, 48.9, 'arm-yard-crates');
addBox(-43.5, -40.9, 45.3, 46.7, 'arm-yard-bench');
addCircle(-39.2, 43.4, 0.36, 'arm-sign');
addCircle(-38.4, 46.4, 0.28, 'arm-buoy-pole');
addBox(-38.1, -36.2, 40.25, 43.55, 'kei-truck');

// 防波堤灯塔基座
addCircle(BREAKWATER.lighthouse.x, BREAKWATER.lighthouse.z, 2.45, 'lighthouse');

// 石阶侧栏：在台阶中段不允许从侧面跨出
function stairInside(x, z, f) {
  return x >= f.x0 && x <= f.x1 && z >= f.zTop + 0.15 && z <= f.zBot - 0.15;
}

export function collidesAt(x, z, radius = PLAYER_RADIUS) {
  for (let i = 0; i < BOX_COLLIDERS.length; i++) {
    const b = BOX_COLLIDERS[i];
    if (x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius) return true;
  }
  for (let i = 0; i < CIRCLE_COLLIDERS.length; i++) {
    const c = CIRCLE_COLLIDERS[i];
    const dx = x - c.x, dz = z - c.z;
    const rr = radius + c.r;
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  return false;
}

// 供控制器使用的移动合法性检查
export function canStand(x, z, feetY, grounded, radius = PLAYER_RADIUS) {
  if (x < WORLD.minX + 0.45 || x > WORLD.maxX - 0.45 || z < WORLD.minZ + 0.45 || z > WORLD.maxZ - 0.45) return null;
  const g = sampleGround(x, z);
  if (g === null) return null;
  for (const f of FLIGHTS) {
    if (stairInside(x, z, f)) {
      if (x < f.x0 + 0.32 || x > f.x1 - 0.32) return null;
    }
  }
  if (grounded) {
    if (g > feetY + STEP_UP) return null;
    if (g < feetY - STEP_DOWN) return null;
  } else if (g > feetY + AIR_STEP) return null;
  if (collidesAt(x, z, radius)) return null;
  return g;
}

// ---------------------------------------------------------------------------
// 区域名称（HUD 左上角显示）
// ---------------------------------------------------------------------------
export function zoneAt(x, z) {
  if (inRect(x, z, WAITING.interior.minX, WAITING.interior.maxX, WAITING.interior.minZ, WAITING.interior.maxZ) || inRect(x, z, -5.8, -2.1, -0.45, 0.95)) {
    return { jp: '日都港フェリー待合所', en: 'FERRY WAITING ROOM' };
  }
  if (inRect(x, z, RESTAURANT.interior.minX, RESTAURANT.interior.maxX, RESTAURANT.interior.minZ, RESTAURANT.interior.maxZ)) {
    return { jp: '洋食コフネ', en: 'YOSHOKU KOFUNE' };
  }
  if (inRect(x, z, 9.6, 25.4, -14.0, -8.8)) return { jp: '洋食コフネ前', en: 'KOFUNE CORNER' };
  if (x <= 2.0 && z > -12.5 && z < 2.2) return { jp: 'フェリー乗場', en: 'FERRY BERTH' };
  if (x < -34 && z >= 8) {
    if (z > 41) return { jp: '日都漁協 荷捌場', en: 'FISHERIES YARD' };
    if (z > 33) return { jp: '日都港 西埠頭', en: 'WEST QUAY' };
    return { jp: '日都港 石段下', en: 'QUAY ARM' };
  }
  if (inRect(x, z, BREAKWATER.minX, -15.5, 49.5, 54.5)) return { jp: '日都港 防波堤', en: 'BREAKWATER' };
  if (z >= -17.5 && z <= 8) return { jp: '日都港 中央岸壁', en: 'DAITO PORT' };
  if (z >= -35) return { jp: '潮風の坂 一丁目', en: 'SHIOMI SLOPE 1' };
  if (z >= -44) return { jp: '潮風の坂 二丁目', en: 'SHIOMI SLOPE 2' };
  if (z >= -52) return { jp: '潮風の坂 三丁目', en: 'SHIOMI SLOPE 3' };
  return { jp: '日都神社 境内', en: 'DAITO SHRINE' };
}

// ---------------------------------------------------------------------------
// 调查点（按 E 触发；纯文本与轻量动作，不依赖外部资源）
// ---------------------------------------------------------------------------
export const POIS = [
  {
    id: 'ferry', x: -10.2, z: 6.3, range: 3.0, prompt: '定期船を見る',
    title: '定期船 日都ヶ島', kicker: 'FERRY',
    text: '日都港と和歌山市・加太を結ぶ定期連絡船。白い船体に青いライン、デッキでは潮の匂いを乗せた風が吹いている。',
  },
  {
    id: 'waiting', x: -11.0, z: 1.6, range: 3.0, prompt: '待合所を調べる',
    title: '日都港フェリー待合所', kicker: 'WAITING ROOM',
    text: '木のぬくもりが残る待合所。窓越しに、手書きの時刻表と、今もゆっくり首を振り続ける扇風機が見える。',
  },
  {
    id: 'notice', x: 8.6, z: 0.5, range: 2.8, prompt: '掲示板を読む',
    title: '町のお知らせ掲示板', kicker: 'NOTICE BOARD',
    text: '「7月24日 日都神社 夏祭り」のポスターが風に揺れている。その隣に貼られた黒枠の紙だけ、なぜか日付が書かれていない。',
  },
  {
    id: 'vending', x: -2.0, z: 1.7, range: 2.4, prompt: '自販機を見る',
    title: 'レトロな自動販売機', kicker: 'VENDING MACHINE',
    text: '冷たいラムネとサイダーが並ぶ。小銭を入れると、懐かしい電子音が港に響いた。',
  },
  {
    id: 'bag', x: -7.3, z: 5.8, range: 2.1, prompt: '置き去りの荷物を見る',
    title: '旅行鞄と携帯電話', kicker: 'LEFT LUGGAGE',
    text: '誰かの旅行鞄。革の取っ手に、まだ昼の熱が残っている。傍らの携帯電話の画面は、ずっと圏外のままだ。',
  },
  {
    id: 'shadow', x: 2.0, z: 3.7, range: 2.6, prompt: '影をじっと見る',
    title: '無主の影', kicker: 'THE SHADOW',
    text: '日の向きに逆らって伸びる、長い影。誰もいないはずの岸壁で、靴音だけがひとつ、遅れて響いた。',
    action: 'anomaly',
  },
  {
    id: 'sandals', x: -29.7, z: 7.1, range: 3.4, prompt: '階段の忘れ物を見る',
    title: '白いサンダルと麦わら帽子', kicker: 'LOW STEPS',
    text: '海へ下りる低い石段に、白いサンダルが揃えて置かれている。麦わら帽子は、風に飛ばされかけて傾いていた。',
  },
  {
    id: 'breakwater', x: -26.0, z: 52.0, range: 4.2, prompt: '灯台を見上げる',
    title: '日都港 防波堤灯台', kicker: 'LIGHTHOUSE',
    text: '紅白の灯台。消波ブロックに白い波が砕け、潮風が頬を撫でていく。',
  },
  {
    id: 'truck', x: -37.3, z: 44.8, range: 2.6, prompt: '軽トラを調べる',
    title: '日都漁協の軽トラック', kicker: 'FISHERIES TRUCK',
    text: '荷台には青いシートと発泡スチロールの魚箱。今日の水揚げを、まだ誰かが待っている。',
  },
  {
    id: 'chalkboard', x: 21.0, z: -8.5, range: 2.7, prompt: '黒板看板を読む',
    title: '洋食コフネ 本日のおすすめ', kicker: 'KOFUNE',
    text: '「本日のおすすめ カツカレー」。サクサクの衣と、秘伝のスパイスが香るカレー。港町の洋食屋の看板メニューだ。',
  },
  {
    id: 'restaurant-door', x: 22.4, z: -11.1, range: 2.5, prompt: '洋食コフネに入る',
    title: '洋食コフネ', kicker: 'RESTAURANT',
    text: 'ドアを開けると、バターとスパイスの匂い。木の葉の天井扇が、ゆっくりと夏の空気をかき混ぜている。',
  },
  {
    id: 'timetable', x: -11.0, z: -8.9, range: 2.7, prompt: '時刻表を見る',
    title: '手書きの時刻表', kicker: 'TIMETABLE',
    text: '加太発と日都ヶ島発、一日六便。丁寧な手書きの文字で、欠航の少ない穏やかな海を思わせる。',
  },
  {
    id: 'kofune-menu', x: 21.2, z: -18.3, range: 2.7, prompt: '黒板メニューを見る',
    title: '洋食コフネの黒板メニュー', kicker: 'BLACKBOARD',
    text: 'カツカレー、オムライス、クリームソーダ。厨房からは、コトコトとカレーの煮える音が聞こえる。',
  },
  {
    id: 'torii', x: -7.0, z: -52.3, range: 3.2, prompt: '鳥居を見上げる',
    title: '日都神社 明神鳥居', kicker: 'TORII',
    text: '朱塗りの鳥居をくぐると、蝉時雨の向こうから祭囃子が微かに聞こえた。七月二十四日、夏祭り。',
  },
  {
    id: 'shrine', x: -7.0, z: -54.25, range: 2.9, prompt: '本殿に参る',
    title: '日都神社 本殿', kicker: 'HONDEN',
    text: '苔むした緑青の屋根。賽銭箱の前で手を合わせると、潮の香りを乗せた風が境内を抜けていった。',
  },
];

export function findPOI(x, z, yaw, rangeScale = 1) {
  let best = null, bestD = Infinity;
  for (const p of POIS) {
    const dx = p.x - x, dz = p.z - z;
    const d = Math.hypot(dx, dz);
    const range = (p.range || 3.0) * rangeScale;
    if (d > range) continue;
    // 略微偏向视线方向：不在视野前方时的可调查距离收紧到 65%
    const forward = -Math.sin(yaw) * dx - Math.cos(yaw) * dz;
    const facing = d < 0.001 ? 1 : forward / d;
    if (facing < -0.35 && d > range * 0.55) continue;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export { FERRY, WAITING, RESTAURANT, SHRINE };
