import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CELL = 512;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

if (!process.argv[2]) {
  console.error("用法: node tools/build-sprite.mjs assets/<分类>");
  process.exit(1);
}

const dir = path.resolve(process.argv[2]);
const category = path.basename(dir);
const list = JSON.parse(await readFile(path.join(dir, "list.json"), "utf8"));
const cols = list.cols;
const rows = Math.ceil(list.items.length / cols);

const namespace = (svg, id) =>
  svg
    .replace(/ id="([^"]+)"/g, (_, name) => ` id="${id}-${name}"`)
    .replace(/url\(#([^)]+)\)/g, (_, name) => `url(#${id}-${name})`)
    .replace(/href="#([^"]+)"/g, (_, name) => `href="#${id}-${name}"`);

const readInner = async ({ file }) => {
  const svg = await readFile(path.join(dir, file), "utf8");
  if (!svg.includes('viewBox="0 0 512 512"')) {
    throw new Error(`${file} 的 viewBox 必须是 0 0 512 512`);
  }
  return svg.slice(svg.indexOf(">", svg.indexOf("<svg")) + 1, svg.lastIndexOf("</svg>"));
};

const items = [];
const cells = [];

for (const [index, item] of list.items.entries()) {
  const x = index % cols;
  const y = Math.floor(index / cols);
  const inner = namespace(await readInner(item), item.id);
  items.push({ id: item.id, name: item.name, x, y });
  cells.push(`<g transform="translate(${x * CELL} ${y * CELL})">${inner}</g>`);
}

const width = cols * CELL;
const height = rows * CELL;
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n${cells.join("\n")}\n</svg>\n`;
const outDir = path.join(root, "web", "assets", "sprites");
const data = {
  image: `assets/sprites/${category}.png`,
  cols,
  rows,
  items,
};

await mkdir(outDir, { recursive: true });
await writeFile(path.join(dir, "sheet.svg"), sheet);
await writeFile(
  path.join(outDir, `${category}.js`),
  `window.SPRITE_SHEETS = window.SPRITE_SHEETS || {};\nwindow.SPRITE_SHEETS[${JSON.stringify(category)}] = ${JSON.stringify(data)};\n`,
);

console.log(`${category}: ${items.length} 张，${cols} 列 × ${rows} 行`);
