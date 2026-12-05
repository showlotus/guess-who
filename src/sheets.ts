import { BACKGROUNDS, badgeOf } from "./themes";

interface SheetList {
  name: string;
  group: string;
  order: number;
  cols: number;
  rows: number;
  items: string[];
}

export interface Sheet extends SheetList {
  id: string;
  image: string;
  badge: string;
  background?: string;
}

export interface Group {
  name: string;
  sheets: Sheet[];
}

export const LEVELS = [
  { id: "easy", name: "初级", count: 30 },
  { id: "medium", name: "中级", count: 45 },
  { id: "hard", name: "高级", count: 60 },
] as const;

export type Level = (typeof LEVELS)[number];

const lists = import.meta.glob<SheetList>("../assets/*/list.json", {
  eager: true,
  import: "default",
});
const images = import.meta.glob<string>("./assets/sheets/*.webp", {
  eager: true,
  import: "default",
});

const idOf = (path: string) => path.split("/").slice(-2, -1)[0];

export const SHEETS: Sheet[] = Object.entries(lists)
  .flatMap(([path, list]) => {
    const id = idOf(path);
    const image = images[`./assets/sheets/${id}.webp`];
    return image
      ? [{ ...list, id, image, badge: badgeOf(id, list.name), background: BACKGROUNDS[id] }]
      : [];
  })
  .sort((a, b) => a.order - b.order);

export const BY_ID = new Map(SHEETS.map((sheet) => [sheet.id, sheet] as [string, Sheet]));

const grouped = new Map<string, Sheet[]>();
for (const sheet of SHEETS) {
  grouped.set(sheet.group, [...(grouped.get(sheet.group) ?? []), sheet]);
}

export const GROUPS: Group[] = [...grouped].map(([name, sheets]) => ({ name, sheets }));
