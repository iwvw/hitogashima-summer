// 区块 D：坡道小镇。石阶主路、洋食コフネ、层叠民居、山顶日都神社与盛夏植被。
import * as THREE from 'three';
import { createTownMaterials, Batcher, Kit } from './town-common.js';
import { buildStairs, FLIGHTS } from './town-stairs.js';
import { buildRestaurant } from './town-restaurant.js';
import { buildHouses } from './town-houses.js';
import { buildShrine } from './town-shrine.js';
import { buildNature } from './town-nature.js';

export function createTown(ctx) {
  const group = new THREE.Group();
  group.name = 'town';
  const t = createTownMaterials(ctx);
  const town = { ...t, anim: [], group };
  ctx.town = town;

  const batcher = new Batcher();
  const kit = new Kit(batcher);

  buildStairs(kit, ctx);
  buildRestaurant(kit, ctx);
  buildHouses(kit, ctx);
  buildShrine(kit, ctx);
  buildNature(kit, ctx);

  const merged = batcher.flush(group, t.mats);
  // 文字招牌等 Basic 材质平面不参与描边/反射
  town.merged = merged;

  return {
    group,
    flights: FLIGHTS.map((f) => ({ ...f })),
    update(time, dt) {
      const list = town.anim;
      for (let i = 0; i < list.length; i++) list[i](time, dt);
    },
  };
}
