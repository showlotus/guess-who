<p align="center">
  <img src="docs/icon.png" width="112" alt="猜猜我是谁图标" />
</p>

# 猜猜我是谁

双人猜物种桌游的电子棋盘。14 个分类、每类 60 个物种，共用一块可点击排除的卡片棋盘。

**在线试玩：** https://showlotus.github.io/guess-who/

![游戏预览](docs/preview.webp)

## 玩法

两位玩家共用同一块棋盘：

1. 选择分类与难度。
2. 各自点击卡片选定自己的物种，也可以用「随机」抽一个（选定结果会显示在顶部开牌区，操作时请让对方回避）。
3. 轮流用只能回答「是 / 否」的问题缩小范围，例如「它会飞吗」「是哺乳动物吗」。
4. 打开「排除」开关，点击卡片标记或取消「已排除」。
5. 先猜中对方物种的玩家获胜。

> 页面负责发牌、选牌和排除标记，不记录轮次与胜负，由玩家现场判定。

## 功能

- **14 个分类**：动物 10 类、植物 4 类，每类 60 个物种
- **三档难度**：初级 30 / 中级 45 / 高级 60，累进式名单
- **两种点击模式**：默认点击卡片选中自己的物种；打开「排除」开关后，点击卡片标记或取消已排除（选中卡同样可排除，且不会改变当前选中）
- **随机抽取与重置**：随机从当前名单抽一个物种；重置清空选中、排除标记并关闭排除开关
- **顺序编号**：卡片按名单顺序展示，左上角编号 1–60，选中卡片带主题色描边
- **主题系统**：每个分类一套主题色与背景图；切换时背景交叉淡入，木框、毡面、工具条和按钮背景色同步过渡
- **纸卡质感**：排除后图片去色、名称划线、编号变灰，并盖上「已排除」印章
- **响应式**：桌面 5 列、手机 3 列；支持键盘操作，并遵循 `prefers-reduced-motion`

## 快速开始

需要 Node.js 22+ 与 pnpm 12.3.4。

```bash
pnpm install
pnpm dev      # http://localhost:5173
pnpm build    # 类型检查 + 构建到 dist/
pnpm preview  # 预览构建产物
```

## 项目结构

```
guess-who/
├── src/
│   ├── App.tsx           # 分类/难度状态、顶栏、开牌区
│   ├── Board.tsx         # 棋盘与卡片布局
│   ├── Card.tsx          # 卡片、编号与排除状态
│   ├── sheets.ts         # 自动发现分类清单与雪碧图
│   ├── themes.ts         # 分类徽章与背景图映射
│   ├── index.css         # 主题变量、牌桌与卡片样式
│   └── assets/
│       ├── sheets/       # 14 张雪碧图（12 × 5）
│       └── backgrounds/  # 14 张背景图 + credits.json
├── assets/
│   ├── categories.md     # 分类与难度规则
│   └── <id>/             # raw.png、prompt.md、list.json
├── tools/build-sprite.py # 原图切格与雪碧图生成
├── public/               # favicon 与主屏图标
├── docs/                 # README 图标与预览图
└── .github/workflows/deploy.yml
```

## 分类与难度

| 分组 | 分类 | id |
|---|---|---|
| 动物 | 哺乳动物 | `mammals` |
| 动物 | 狗的品种 | `dogs` |
| 动物 | 猫的品种 | `cats` |
| 动物 | 鸟类 | `birds` |
| 动物 | 鱼类 | `fish` |
| 动物 | 虾蟹 | `crustaceans` |
| 动物 | 海洋动物 | `sea-animals` |
| 动物 | 虫类 | `bugs` |
| 动物 | 爬行与两栖动物 | `reptiles` |
| 动物 | 恐龙 | `dinosaurs` |
| 植物 | 水果 | `fruits` |
| 植物 | 蔬菜 | `vegetables` |
| 植物 | 花朵 | `flowers` |
| 植物 | 树木 | `trees` |

难度采用累进式名单，每个分类只维护一份按难度排序的 60 个物种：

| 难度 | 数量 | 构成 |
|---|---:|---|
| 初级 | 30 | 名单第 1–30 个，最常见、最好认 |
| 中级 | 45 | 第 1–45 个 |
| 高级 | 60 | 第 1–60 个，包含最冷门或最容易混淆的物种 |

## 素材与切图

每个分类的原料放在 `assets/<id>/`：

- `raw.png`：10 列 × 6 行、透明背景的 60 格原图
- `prompt.md`：生图提示词与 60 个物种名单（顺序即难度顺序）
- `list.json`：名称、分组、排序与格子数

切格并生成雪碧图：

```bash
python3 tools/build-sprite.py assets/mammals
python3 tools/build-sprite.py assets/mammals assets/dogs
```

需要 Python 3 以及 Pillow、numpy、scipy。脚本会按连通块自动选择切法，输出 `src/assets/sheets/<id>.webp`（12 列 × 5 行、单格 256px），并更新对应分类的 `list.json`。需要单独替换某一格时，把图片放到 `assets/<id>/fixes/<物种名>.png` 后重新运行即可。

## 主题与背景

- 14 套主题变量定义在 `src/index.css` 的 `.scene[data-theme="<id>"]` 中，包括毛毡色、木框色、强调色和背景遮罩
- 背景图位于 `src/assets/backgrounds/<id>.webp`，运行时全部走本地资源
- 图片来源与授权记录在同目录的 `credits.json`

## 部署

推送 `master` 分支会触发 GitHub Actions，自动构建并发布到 GitHub Pages；也可以在 Actions 页面手动触发。构建产物使用相对路径，可部署在任意子路径下。

- 线上地址：https://showlotus.github.io/guess-who/
- 工作流：`.github/workflows/deploy.yml`

## 素材说明

- 背景图来自 Pexels，遵循 Pexels License（免费商用、无需署名），来源见 `src/assets/backgrounds/credits.json`
- 物种图片由 GPT Image 生成，生图提示词见各分类的 `prompt.md`

## 许可证

代码以 [MIT License](LICENSE) 发布。物种图片和背景图不包含在 MIT 授权范围内，分别遵循各自的来源说明。
