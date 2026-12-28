// 区块 B：定期渡轮「日都ヶ島」号（含客舱与驾驶舱室内、舷梯）与两艘白色渔船。
import * as THREE from 'three';
import { BOATS } from '../core/constants.js';
import { createVesselAssets } from './vessels-kit.js';
import { buildFerry } from './vessels-ferry.js';
import { buildBoats } from './vessels-boats.js';

export function createVessels(ctx) {
  const group = new THREE.Group();
  group.name = 'vessels';
  const assets = createVesselAssets(ctx);

  const ferry = buildFerry(ctx, assets);
  group.add(ferry.root);
  group.add(ferry.extra);

  const boats = buildBoats(ctx, assets, BOATS);
  group.add(boats.group);
  group.add(boats.ropeGroup);

  function update(t, dt) {
    ferry.update(t, dt, ctx);
    boats.update(t, dt, ctx);
  }

  return { group, update, ferry, boats, assets };
}
