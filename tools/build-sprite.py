import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

SRC_COLS = 10
SRC_ROWS = 6
OUT_COLS = 12
OUT_ROWS = 5
CELL = 256
FILL = 0.9
ALPHA_MIN = 8
BLOB_MIN = 32
SMALL = 0.25
LARGE = 1.3
PART = 0.1
MERGE = 0.5

ROOT = Path(__file__).resolve().parent.parent


def read_names(prompt):
    block = re.search(r"```text\n(.*?)```", prompt.read_text(encoding="utf-8"), re.S)
    rows = re.findall(r"^第 (\d) 行：(.+)$", block.group(1) if block else "", re.M)
    names = [re.sub(r"（.*?）", "", name).strip() for _, line in rows for name in line.split("、")]
    ordered = [int(no) for no, _ in rows] == list(range(1, SRC_ROWS + 1))
    sized = all(len(line.split("、")) == SRC_COLS for _, line in rows)
    if not (ordered and sized):
        raise SystemExit(f"{prompt}：名单应为 {SRC_ROWS} 行 × {SRC_COLS} 个")
    if len(set(names)) != len(names):
        raise SystemExit(f"{prompt}：名单有重名")
    return names


def read_catalog(catalog):
    entries = {}
    group = None
    for line in catalog.read_text(encoding="utf-8").splitlines():
        heading = re.match(r"^## 一级：(.+?)（", line)
        if heading:
            group = heading.group(1)
            continue
        row = re.match(r"^\| (.+?) \| `([\w-]+)` \|", line)
        if row and group:
            entries[row.group(2)] = {"name": row.group(1), "group": group, "order": len(entries)}
    return entries


def read_alpha(image_path):
    image = Image.open(image_path)
    transparent = image.mode in ("RGBA", "LA") or (
        image.mode == "P" and "transparency" in image.info
    )
    if not transparent:
        raise SystemExit(f"{image_path}：没有透明通道，请按 prompt.md 的兜底改法重出")
    return image.convert("RGBA")


def check_transparent(image_path, alpha):
    clear = alpha <= ALPHA_MIN
    corners = (clear[0, 0], clear[0, -1], clear[-1, 0], clear[-1, -1])
    if not all(corners) or clear.mean() < 0.3:
        raise SystemExit(f"{image_path}：背景不是真透明，请按 prompt.md 的兜底改法重出")


def blobs_from_labels(labels, count):
    areas = np.bincount(labels.ravel())
    boxes = ndimage.find_objects(labels)
    centers = ndimage.center_of_mass(labels > 0, labels, range(1, count + 1))
    blobs = []
    for i in range(1, count + 1):
        rows, cols = boxes[i - 1]
        blobs.append((int(areas[i]), (cols.start, rows.start, cols.stop, rows.stop), centers[i - 1]))
    return blobs


def find_blobs(rgba):
    mask = rgba[..., 3] > BLOB_MIN
    labels, count = ndimage.label(mask, structure=np.ones((3, 3)))
    return labels, blobs_from_labels(labels, count)


def split_touching(rgba):
    mask = rgba[..., 3] > BLOB_MIN
    for iterations in (3, 4, 5, 6, 8):
        eroded = ndimage.binary_erosion(mask, structure=np.ones((3, 3)), iterations=iterations)
        seeds, count = ndimage.label(eroded, structure=np.ones((3, 3)))
        areas = np.bincount(seeds.ravel())
        keep = [i for i in range(1, count + 1) if areas[i] >= 400]
        if len(keep) != SRC_COLS * SRC_ROWS:
            continue
        remap = np.zeros(count + 1, dtype=np.int32)
        for new, old in enumerate(keep, start=1):
            remap[old] = new
        seeds = remap[seeds]
        nearest = ndimage.distance_transform_edt(
            seeds == 0, return_distances=False, return_indices=True
        )
        full = seeds[tuple(nearest)]
        full[~mask] = 0
        return full, len(keep)
    return None, 0


def cut_tile(rgba, labels, blobs, candidates, frame):
    if not candidates:
        return None, ["空格"]
    main = max(candidates, key=lambda i: blobs[i - 1][0])
    main_area, _, (main_y, main_x) = blobs[main - 1]
    limit = MERGE * min(frame)
    keep = []
    for i in candidates:
        area, _, (cy, cx) = blobs[i - 1]
        distance = ((cy - main_y) ** 2 + (cx - main_x) ** 2) ** 0.5
        if area >= PART * main_area and distance <= limit:
            keep.append(i)
    box = (
        min(blobs[i - 1][1][0] for i in keep),
        min(blobs[i - 1][1][1] for i in keep),
        max(blobs[i - 1][1][2] for i in keep),
        max(blobs[i - 1][1][3] for i in keep),
    )
    x0, y0, x1, y1 = box
    tile = rgba[y0:y1, x0:x1].copy()
    tile[..., 3] = np.where(np.isin(labels[y0:y1, x0:x1], keep), tile[..., 3], 0)

    problems = []
    if len(keep) > 1:
        problems.append("多块")
    if max(x1 - x0, y1 - y0) < SMALL * min(frame):
        problems.append("过小")
    if max(x1 - x0, y1 - y0) > LARGE * max(frame):
        problems.append("过大")
    if x0 == 0 or y0 == 0 or x1 == rgba.shape[1] or y1 == rgba.shape[0]:
        problems.append("贴图边")
    return Image.fromarray(tile), problems


def assign_blobs(blobs, cell_w, cell_h):
    expected = SRC_COLS * SRC_ROWS
    significant = [i for i, (area, _, _) in enumerate(blobs) if area >= 400]
    if len(significant) == expected:
        order = sorted(significant, key=lambda i: blobs[i][2][0])
        cells = {}
        owner = {}
        for row in range(SRC_ROWS):
            ids = order[row * SRC_COLS : (row + 1) * SRC_COLS]
            ids.sort(key=lambda i: blobs[i][2][1])
            for col, i in enumerate(ids):
                index = row * SRC_COLS + col
                cells[index] = [i + 1]
                owner[i] = index
        for i, (_, _, (cy, cx)) in enumerate(blobs):
            if i in owner:
                continue
            nearest = min(
                significant,
                key=lambda s: (blobs[s][2][0] - cy) ** 2 + (blobs[s][2][1] - cx) ** 2,
            )
            cells[owner[nearest]].append(i + 1)
        return cells, "rank"
    if len(significant) > expected:
        cells = {}
        for i, (_, _, (cy, cx)) in enumerate(blobs, start=1):
            col = min(SRC_COLS - 1, max(0, round(cx / cell_w - 0.5)))
            row = min(SRC_ROWS - 1, max(0, round(cy / cell_h - 0.5)))
            cells.setdefault(row * SRC_COLS + col, []).append(i)
        return cells, "nearest"
    return {}, "grid"


def cell_index_map(shape, cell_w, cell_h):
    yy, xx = np.mgrid[0 : shape[0], 0 : shape[1]]
    cols = np.clip(np.rint(xx / cell_w - 0.5), 0, SRC_COLS - 1).astype(np.int32)
    rows = np.clip(np.rint(yy / cell_h - 0.5), 0, SRC_ROWS - 1).astype(np.int32)
    return rows * SRC_COLS + cols


def cut_by_cell(rgba, cell_of, index, frame):
    mask = (cell_of == index) & (rgba[..., 3] > BLOB_MIN)
    if not mask.any():
        return None, ["空格"]
    ys, xs = np.nonzero(mask)
    x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    tile = rgba[y0:y1, x0:x1].copy()
    tile[..., 3] = np.where(mask[y0:y1, x0:x1], tile[..., 3], 0)

    problems = []
    if max(x1 - x0, y1 - y0) < SMALL * min(frame):
        problems.append("过小")
    if x0 == 0 or y0 == 0 or x1 == rgba.shape[1] or y1 == rgba.shape[0]:
        problems.append("贴图边")
    return Image.fromarray(tile), problems


def fit_tile(tile):
    scale = CELL * FILL / max(tile.size)
    size = (max(1, round(tile.width * scale)), max(1, round(tile.height * scale)))
    canvas = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    canvas.paste(tile.resize(size, Image.Resampling.LANCZOS), ((CELL - size[0]) // 2, (CELL - size[1]) // 2))
    return canvas


def build(dir_path):
    for required in ("prompt.md", "raw.png"):
        if not (dir_path / required).exists():
            raise SystemExit(f"{dir_path}：缺少 {required}")

    category = dir_path.name
    names = read_names(dir_path / "prompt.md")
    catalog = read_catalog(ROOT / "assets" / "categories.md")
    if category not in catalog:
        raise SystemExit(f"{ROOT / 'assets' / 'categories.md'} 里没有找到 `{category}`")
    source = read_alpha(dir_path / "raw.png")
    source_rgba = np.asarray(source)
    check_transparent(dir_path / "raw.png", source_rgba[..., 3])
    cell_w, cell_h = source.width / SRC_COLS, source.height / SRC_ROWS
    labels, blobs = find_blobs(source_rgba)
    cells, mode = assign_blobs(blobs, cell_w, cell_h)
    if mode == "grid":
        split_labels, split_count = split_touching(source_rgba)
        if split_labels is not None:
            labels = split_labels
            blobs = blobs_from_labels(labels, split_count)
            cells, mode = assign_blobs(blobs, cell_w, cell_h)
            mode += "+split"
    cell_of = cell_index_map(source_rgba.shape, cell_w, cell_h) if mode == "grid" else None

    sheet = Image.new("RGBA", (OUT_COLS * CELL, OUT_ROWS * CELL), (0, 0, 0, 0))
    problems = []
    if min(cell_w, cell_h) < CELL * 0.75:
        problems.append(
            f"原图单格 {cell_w:.0f}×{cell_h:.0f} px，不足 {CELL * 0.75:.0f} px，放大后会偏软，建议用更高分辨率的原图"
        )

    for index, name in enumerate(names):
        rgba, image_labels, image_blobs, frame = source_rgba, labels, blobs, (cell_w, cell_h)
        candidates = cells.get(index, [])
        fix = dir_path / "fixes" / f"{name}.png"
        if fix.exists():
            fixed = read_alpha(fix)
            rgba = np.asarray(fixed)
            image_labels, image_blobs = find_blobs(rgba)
            candidates = range(1, len(image_blobs) + 1)
            frame = (fixed.width, fixed.height)
            tile, flags = cut_tile(rgba, image_labels, image_blobs, candidates, frame)
        elif mode == "grid":
            tile, flags = cut_by_cell(source_rgba, cell_of, index, frame)
        else:
            tile, flags = cut_tile(rgba, image_labels, image_blobs, candidates, frame)
        for flag in flags:
            problems.append(f"{index + 1:02d} {name}：{flag}")
        if tile is not None:
            sheet.paste(fit_tile(tile), ((index % OUT_COLS) * CELL, (index // OUT_COLS) * CELL))

    out_dir = ROOT / "src" / "assets" / "sheets"
    out_dir.mkdir(parents=True, exist_ok=True)
    sheet_path = out_dir / f"{category}.webp"
    sheet.save(sheet_path, "WEBP", quality=92, method=6)

    data = dict(catalog[category], cols=OUT_COLS, rows=OUT_ROWS, items=names)
    (dir_path / "list.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"{category}：{len(names)} 张，原图 {source.width}×{source.height}，单格 {cell_w:.0f}×{cell_h:.0f} px，"
        f"切法 {mode}，输出 {sheet_path.relative_to(ROOT)}（{sheet_path.stat().st_size / 1048576:.1f} MB）"
    )
    for problem in problems:
        print(f"  ⚠️ {problem}")
    return bool(problems)


dirs = [Path(arg).resolve() for arg in sys.argv[1:]]
if not dirs:
    raise SystemExit("用法: python3 tools/build-sprite.py assets/<分类> [...]")
sys.exit(any([build(dir_path) for dir_path in dirs]))
