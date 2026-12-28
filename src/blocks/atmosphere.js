// 区块 F：天空穹顶、入道云、远岛、海鸥与无主黑影
import * as THREE from 'three';
import { createSky, createFarIslands } from './atmosphere-sky.js';
import { createClouds } from './atmosphere-clouds.js';
import { createGulls } from './atmosphere-gulls.js';
import { createAnomaly } from './atmosphere-anomaly.js';

export function createAtmosphere(ctx) {
  const group = new THREE.Group();
  group.name = 'atmosphere';

  // 1) 钴蓝晴空穹顶（始终包围相机，保留给水面倒影采样）
  const sky = createSky(ctx);
  group.add(sky.mesh);

  // 2) 入道云与远处点缀云
  const clouds = createClouds(ctx);
  group.add(clouds.group);

  // 3) 远处离岛剪影
  const islands = createFarIslands(ctx);
  group.add(islands.group);

  // 4) 海鸥群与停歇海鸥
  const gulls = createGulls(ctx);
  group.add(gulls.group);

  // 5) 无主黑影与墨色涟漪（写入 ctx.anomaly）
  const anomaly = createAnomaly(ctx);
  group.add(anomaly.group);

  function update(t, dt, ctx) {
    clouds.update(t, dt, ctx);
    gulls.update(t, dt, ctx);
    anomaly.update(t, dt, ctx);
  }

  return { group, update, sky, clouds, islands, gulls, anomaly };
}
