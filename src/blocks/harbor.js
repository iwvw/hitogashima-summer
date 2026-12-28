// 区块 C 入口：日都港フェリー待合所外观、码头前沿与码头臂渔具、防波堤与红白灯塔。
import * as THREE from 'three';
import { buildStation } from './harbor-station.js';
import { buildQuay } from './harbor-quay.js';
import { buildArm } from './harbor-arm.js';
import { buildBreakwater } from './harbor-breakwater.js';

export function createHarbor(ctx) {
  const group = new THREE.Group();
  group.name = 'harbor';
  const updaters = [];
  const addUpdate = (fn) => updaters.push(fn);

  buildStation(ctx, group);
  buildQuay(ctx, group, addUpdate);
  buildArm(ctx, group, addUpdate);
  buildBreakwater(ctx, group, addUpdate);

  return {
    group,
    update(t, dt, c) {
      for (const fn of updaters) fn(t, dt, c);
    },
    anchors: {
      station: { x: -11, y: 0, z: -6.5 },
      noticeBoard: { x: 8.6, y: 0, z: -1.0 },
      warningSign: { x: 25.5, y: 0, z: 6.2 },
      vending: { x: -1.87, y: 0, z: 0.12 },
      lighthouse: { x: -16.9, y: 1.1, z: 52.0 },
      ramp: { x: -34, y: 0, z: 31.1 },
      buoys: [{ x: -30.6, z: 41.2 }, { x: -31.2, z: 37.0 }],
      winch: { x: -45.0, z: 24.6 },
      crane: { x: -42.2, z: 26.8 },
      netRack: { x: -44.9, z: 20.0 },
    },
  };
}
