// 区块 E 入口：日都港フェリー待合所与洋食コフネ的室内陈设、灯具与室内动效。
import * as THREE from 'three';
import { createInteriorMats } from './interiors-common.js';
import { buildWaiting } from './interiors-waiting.js';
import { buildRestaurant } from './interiors-restaurant.js';

export function createInteriors(ctx) {
  const group = new THREE.Group();
  group.name = 'interiors';

  const mats = createInteriorMats(ctx);
  const waiting = buildWaiting(ctx, mats);
  const restaurant = buildRestaurant(ctx, mats);
  group.add(waiting.group, restaurant.group);

  const lights = [];
  group.traverse((o) => {
    if (o.isPointLight) lights.push(o);
  });

  return {
    group,
    waiting: waiting.group,
    restaurant: restaurant.group,
    lights,
    update(t, dt, ctx) {
      waiting.update(t, dt);
      restaurant.update(t, dt);
    },
  };
}
