# 模块开发契约（所有子代理必读）

项目：`/opt/code/hitogashima-summer`
目标：three.js 程序化微缩场景「盛夏離島・日都ヶ島」，最终由 `tools/build.mjs` 打包为一个自包含 `dist/index.html`。
构建：`npm run build`（esbuild 打包 `src/main.js` 并内联进模板）。**运行时零外部请求**：不能 fetch、不能加载图片/模型/字体/贴图文件，所有几何与贴图用代码和 canvas 生成。

## 1. 模块接口

每个区块只写自己的文件，**不要修改 `src/core/*`、`src/main.js`、`src/template.html` 或别人的区块文件**。如确需共享改动，在自己的汇报里说明，由主代理整合。

```js
// src/blocks/xxx.js
import * as THREE from 'three';
import { ... } from '../core/utils.js';
import { ... } from '../core/constants.js';

export function createXxx(ctx) {
  const group = new THREE.Group();
  group.name = 'xxx';
  // 构建所有网格，全部 add 到 group 或其子 group
  return { group, update(t, dt, ctx) { /* 可选 */ }, ...自定义字段 };
}
```

- `ctx` 提供：`ctx.THREE`、`ctx.scene`、`ctx.camera`、`ctx.renderer`、`ctx.controls`、`ctx.root`、`ctx.mats`（共享材质）、`ctx.palette`（色板）、`ctx.post`、`ctx.lights`、`ctx.time`、`ctx.dt`、`ctx.params`、`ctx.layers`、`ctx.anchors`、`ctx.anomaly`、`ctx.onUpdate(fn)`。也可以直接 import `three` 和 `core` 工具。
- `update(t, dt, ctx)`：`t` 为秒（动画时间），`dt` 为帧间隔。当页面处于冻结截图模式 `?freeze=1` 时 `dt=0`，所以**不要用 `performance.now()` 或 `Date.now()` 驱动动画**，必须使用 `t` 与累计的 `dt`。位置、旋转等随时间变化优先写成 `t` 的函数（如 `sin(t * k)`），保证冻结截图一致。
- 不创建新的 WebGLRenderer、不修改 `scene.background`、不创建 OrbitControls、不添加 DOM 元素或界面（第一人称 HUD 与菜单由 `src/template.html` 和 `src/game/` 统一提供，各区块模块不要自行创建 DOM）。
- 可以使用 `THREE.PointLight`，但总数控制在 8 盏以内、距离/衰减合理，不要开点光源阴影。

## 2. 世界坐标（详见 `src/core/constants.js`）

- 底座正方形 `x,z ∈ [-60, 60]`；底座底 `y=-23`；码头平面 `y=0`；海平面 `y=-1.8`；海床约 `y=-16.2`。**+y 向上，+z 朝画面前方，+x 朝右。** 初始镜头在右前上方（+x,+z）看向左后方。
- 陆地（T0~T4 层叠台地，从左前码头臂到后方山顶）：
  - 主陆地 `x∈[-60,32], z∈[-60,8]`；左前伸出的 L 形码头臂 `x∈[-60,-34], z∈[8,60]`。
  - `T0 y=0`：`z∈[-25,8]`；`T1 y=4.2`：`z∈[-35,-25]`；`T2 y=8.8`：`z∈[-44,-35]`；`T3 y=13.8`：`z∈[-52,-44]`；`T4 y=19.5`：`z∈[-60,-52]`；每层 `x∈[-60,32]` 均为实心台地，由底座区块砌筑。
  - 陆地在海里的 exposed 岸壁：前岸壁 `z=8, x∈[-34,32]`；码头臂内侧 `x=-34, z∈[8,60]`；右岸壁 `x=32, z∈[-25,8]`；T1~T4 的临水立面在 `x=32` 随着台地逐级升高；T0~T4 的台地前缘在各自 `minZ` 处形成挡土墙。
- 水域（底座区块负责）：前方港池 `x∈[-34,60], z∈[8,60]` + 右侧水道 `x∈[32,60], z∈[-60,8]`，水面 `y=-1.8`，两者连通。`x∈[-60,-34],z∈[8,60]` 是码头臂陆地。
- L 形码头：主码头 `T0` + 左前臂。前岸壁 `z=8` 是渡轮泊位；右岸壁 `x=32` 是渔船泊位。
- 关键建筑/物件坐标看 `constants.js`：
  - `FERRY`：渡轮中心 `(-2, 13.4)`，沿 x 轴横靠在前岸壁外，船身长 34（x 约 -19..15），宽 8.2（z 约 9.3..17.5），水面 -1.8，主甲板约 y=1.15，顶棚顶约 8.2，舷梯位置 `gangwayX=-13.4` 从码头 `z≈7.8` 搭到船甲板。
  - `BOATS`：两艘渔船在右岸壁外 `x≈37.6..38`，z=-8 和 z=-23.5，船身沿 z 轴，长度约 11。
  - `WAITING`：待合所壳体 `x∈[-21,-1], z∈[-12.5,-0.5]`，正面朝 +z（`frontZ=-0.5`）。地板 y=0.2，吊顶 3.7，屋脊 6.7。开窗/门坐标见常量，外观区块负责留洞与玻璃，室内区块负责家具。
  - `RESTAURANT`：洋食コフネ `x∈[10,25], z∈[-23,-12]`，正面朝 +z（`frontZ=-12`）。地板 0.2，吊顶 3.8，屋脊 7.3。橱窗、门、侧窗、木廊檐、红白遮阳篷、脚踏车、黑板立牌位置见常量；外观区块留洞+玻璃，室内区块负责陈设。
  - `SHRINE`：山顶神社在 T4，主坐标 `(-7, 19.5, -56.2)`，鸟居在 `z=-53.0`，宽 7.4 高 7.6。
  - `QUAY_EDGE`：系船柱、灯柱参考站位。`ANOMALY`：无主黑影与水下暗影坐标。`TRACES`：旅行袋/手机、凉鞋/草帽、脚踏车。

## 3. 美术风格（必须遵守）

- 日式动画电影三渲二：高明度强日照、利落硬阴影、冷色靛蓝阴影。全局太阳方向为左前上方 `(-58, 92, 56)` → 目标 `(0,0,-10)`，阴影落向右后。主代理已建好灯光，不要移动太阳。
- 用 `MeshToonMaterial`（`toon(color, opts)`、`ctx.mats.*`）或 `MeshBasicMaterial`（发光/文字/灯箱）。不要用 PBR Standard 材质做大面积表面（玻璃可用 `ctx.mats.glass` / `glassClear`）。所有纹理走 `canvasTexture`，注意色彩空间由工具设置好。
- 颜色主调：钴蓝晴空、海玻璃青/翠绿海水、被晒白的米白混凝土、深褐木造民居、深蓝灰瓦顶；朱红鸟居、白蓝渡轮、明黄黑警示条、橙红救生圈、碎金高光。
- 细而干净的描边由主代理的后期管线统一处理：实体网格正常 `castShadow=true, receiveShadow=true` 即可；**透明材质（玻璃、水、光晕、粒子）、文字贴片、天空/云不要描边**，创建时设置 `opts.noOutline` 或 `mesh.userData.noOutline = true`（`signBoard` 已自动处理文字面）。透明材质用 `depthWrite:false`。
- 表面要有细节层次：木板、瓦片、混凝土、锈迹、盐渍、手写漆字等，通过 canvas 纹理与几何叠层实现，避免单一纯色大平面。
- 所有场景内文字必须是**纯正日语**；字号大、清晰、可读。用 `signTexture / signBoard`（自动优先使用内嵌字体 `IslandJP` 圆体、`IslandDisplay` 粗黑体、`IslandSerif` 明朝体）。文字内容不要出现中文简体或乱码。草图阶段可直接跑 `python3 tools/make_fonts.py` 重新生成字体子集（主代理最终也会重跑）。
- 区块内部不做现代 UI、不做 HUD、不在画面上叠字（游戏化 HUD 属于主模板层）。
- 性能：优先合并重复静态小几何体（`mergedMesh`/`mergeGeo`），树冠、鱼群、卵石等重复元素可用 `InstancedMesh`；场景预算约 1M 三角、800 draw calls 以内。先保证精细度，但别为每一颗碎石建独立 Mesh。

## 4. 工具速查（`src/core/utils.js` / `materials.js`）

- `mesh(geo, mat, parent, x, y, z, {rx,ry,rz,cast,receive,noOutline})`；`box/boxAtBase/cyl/sphere/ico/plane/torus/rod/roundedBox`；`tube/cable/catenaryPoints`；`group(parent,name)`；`mergeGeo/mergedMesh/xform`。
- `boxAtBase(w,h,d,mat,x,yBase,z,parent)` 的 y 以底面定位；`box(...)` 的 y 是几何中心。`rod(a,b,r,mat,parent)` 用端点坐标。
- `setShadow(obj, true, true)`、`markNoOutline(obj)`、`markNoReflect(obj)`。
- 纹理：`canvasTexture(w,h,(g,w,h)=>{...},{repeat:[u,v]})`、`concreteTexture(seed,{base,repeat})`、`woodTexture(seed,{base,vertical,planks,repeat})`、`stoneTexture(seed,{repeat})`、`tileTexture(seed,{base,repeat})`、`signTexture(text,opts)`、`signBoard(parent,text,{x,y,z,rotY,width,height,bg,color,border,stroke,strokeWidth,font,weathering,size,weight,...})`。
- 随机：`rng(seed)` 返回 `[0,1)` 生成器，`range(rnd,a,b)`、`pick(rnd, arr)`、`deg(x)`、`TAU`、`clamp/lerp/smoothstep`。不要用 `Math.random()` 决定静态布局，保证每次画面稳定。
- 材质：`ctx.mats.*`（`concrete/concretePlain/concreteShade/plasterWhite/plasterCream/woodDark/woodMid/woodLight/woodBeam/woodWarm/woodPale/stone/stonePlain/tile/tileLight/roofRust/torii/toriiDark/iron/ironLight/steel/chrome/brass/navy/white/offWhite/red/orange/yellow/green/leaf/leafDeep/leafBright/trunk/rope/ropeWet/black/glass/glassClear/bulbWarm/bulbCool`），色板 `ctx.palette` 或 `PALETTE`。需要特殊颜色时用 `toon(color, {map, soft:true})` 自建并复用。`MeshToonMaterial` 的 `color` 会乘 `map`，纯色材质直接给颜色。
- 招牌命令：`signBoard(group, '日都港フェリー待合所', { x, y, z, width: 12, height: 1.2, bg:'#1650a0', color:'#ffffff', border:'#ffffff', weather:true, boardColor:0x143b78 })`。平面默认面向 +z，`rotY` 旋转。

## 5. 几何与渲染注意事项

- 位置全部用世界坐标构建，`group.position` 保持 (0,0,0) 即可（除非有整体动画需要）。
- 面向 +z 的平面在 three.js 中法线朝 +z；若希望面朝 -z，设置 `rotation.y = Math.PI`。对室内墙面/文字双面都可见时可用 `side: THREE.DoubleSide` 或建两面。
- 透明排序问题：大片玻璃不要彼此重叠太多；玻璃 `depthWrite:false, renderOrder` 适当调大（如 5）。室内道具必须在玻璃后仍能透过看到，不要把玻璃做成不透明或过暗。
- `PlaneGeometry` 默认单面，做地面时 `rotation.x = -Math.PI/2` 法线朝上；也可以直接用薄 `BoxGeometry`，更不易出错。
- 水面/水下焦散/倒影由底座区块单独处理；其他区块不要在水域或海床区域放不透明地面。底座区块必须在完成后保持水域透明可见水下。
- 建完后运行 `npm run build` 验证自己的文件无语法/导入错误（其他模块可能还是桩，属正常）。不要一次运行多个构建脚本没必要。完成时向主代理汇报：文件路径、导出的工厂名、关键坐标/落点、更新函数逻辑、尚未解决的冲突或风险。
