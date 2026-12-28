# 盛夏離島・日都ヶ島

以《夏日重现》的盛夏离岛氛围为灵感的 three.js 程序化微缩场景。整个作品最终打包为**一个自包含的单文件 HTML**：不加载任何外部模型、贴图、字体或脚本，浏览器直接打开即可自由拖拽、旋转、缩放观看，画面上没有任何界面元素。

- 在线预览：<https://iwvw.github.io/hitogashima-summer/>
- 成品文件：`dist/index.html`（也发布在仓库的 `docs/index.html`）

## 操作

| 操作 | 效果 |
| --- | --- |
| 左键拖拽 / 单指拖动 | 旋转视角 |
| 滚轮 / 双指捏合 | 缩放 |
| 右键拖拽 / 双指拖动 | 平移 |

## 场景内容

- **底座与水域**：120×120 的层叠台地山体与 L 形码头，混凝土岸壁剖面带潮位线、藤壶牡蛎、海藻、系船环与锈梯；透明翠绿至海蓝水体剖面、白沙碎石海床、焦散光纹、色块化平面倒影、沉底轮胎、锚链、海草与鱼群。
- **船艇**：白蓝定期渡轮「日都ヶ島」带客舱与驾驶舱完整内饰，两艘白色小渔船随波轻晃。
- **码头与待合所**：护轮坎警示条、铸铁系船柱、港口灯柱、鱼箱、渔网、绞盘吊杆、滑道与倒扣舢板、系船浮标、防波堤红白灯塔；「日都港フェリー待合所」外观、复古自动贩卖机、社区告示栏与祭典海报。
- **坡道小镇与洋食コフネ**：蜿蜒石阶、层叠昭和木造民居、瓦顶、空调外机、晾衣杆、电线杆与交错电线、绣球花、藤蔓、风向袋；街角西餐厅「洋食コフネ」外观与室内陈设；山顶朱红「日都神社」鸟居与本殿。
- **室内**：待合所候船长椅、售票窗口、手写时刻表、摇头电风扇；餐厅卡座、格纹桌布、吧台、收银机、粉笔菜单、咖喱铜锅、猪排咖喱、旋转木叶吊扇；渡轮客舱与驾驶舱。
- **盛夏天空与动效**：钴蓝晴空、巨型入道云、远岛剪影、盘旋与停歇的海鸥、水波与倒影、鱼群海草、风动物件、蒸汽与风扇。
- **悬疑彩蛋**：码头开阔地上的无主修长黑影、黑框启事、水下礁石暗影中的暗墨轮廓与白沙上的白色贝壳发饰；每隔数十秒会发生一次极轻微的同步异变。

## 本地构建

```bash
npm install
npm run fonts     # 按源码实际用字重新生成内嵌日文字体子集
npm run build     # 生成 dist/index.html
npm run build:min # 压缩版（GitHub Pages 实际发布的版本）
npm run check     # 无头 Chromium 离线校验：零外部请求、无 UI、交互可用
```

截图与调试（不属于页面 UI）：

```bash
node tools/shot.mjs --view=hero --out=/tmp/opencode/hero.png
node tools/views.mjs --views=hero,harbor,town,restaurant,waiting,ferry,cabin,underwater
```

支持的视角预设见 `src/core/constants.js` 的 `VIEW_PRESETS`；也可用 URL 参数 `?view=hero&t=6&freeze=1` 复现固定画面。

## 源码结构

```
src/
  main.js                 # 渲染器、灯光、OrbitControls、模块编排、调试接口
  template.html           # 单文件 HTML 模板
  core/
    constants.js          # 世界坐标、建筑开口、取景预设、彩蛋落点
    utils.js              # 几何、缆绳、canvas 纹理、招牌等工具
    materials.js          # 色阶、色板、共享材质
    post.js               # 色阶后期 + 深度/法线描边合成
    fonts.css             # 内嵌日文字体子集（自动生成）
  blocks/
    base-water*.js        # 底座、台地、岸壁、水面反射、水下世界、消波块
    vessels*.js           # 渡轮外观与客舱/驾驶舱、渔船
    harbor*.js            # 码头设施、防波堤灯塔、待合所外观
    town*.js              # 石阶、洋食コフネ外观、民居、神社鸟居、植被电线
    interiors*.js         # 待合所与餐厅室内陈设
    atmosphere*.js        # 天空、入道云、远岛、海鸥、无主黑影与异变
tools/
  build.mjs               # esbuild 打包并内联为单文件
  make_fonts.py           # 字体子集化与 base64 内嵌
  shot.mjs / views.mjs    # 无头浏览器截图
  offline_check.mjs       # 离线/交互/无 UI 校验
  deploy_pages.sh         # GitHub Pages 发布
docs/CONTRACT.md          # 各区块共享的坐标与接口契约
```

## 字体与许可

内嵌的日文字体子集来自 Google Fonts 的 SIL Open Font License 字体：Dela Gothic One、Zen Maru Gothic、Shippori Mincho。three.js 以 MIT 许可使用并打包进单文件。
