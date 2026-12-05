const BADGES: Record<string, string> = {
  mammals: "哺",
  dogs: "狗",
  cats: "猫",
  birds: "鸟",
  fish: "鱼",
  crustaceans: "虾",
  "sea-animals": "海",
  bugs: "虫",
  reptiles: "爬",
  dinosaurs: "龙",
  fruits: "果",
  vegetables: "蔬",
  flowers: "花",
  trees: "树",
};

const backgrounds = import.meta.glob<string>("./assets/backgrounds/*.webp", {
  eager: true,
  import: "default",
});

export const BACKGROUNDS: Record<string, string> = Object.fromEntries(
  Object.entries(backgrounds).map(([path, url]) => [path.split("/").pop()!.replace(".webp", ""), url]),
);

export const badgeOf = (id: string, name: string) => BADGES[id] ?? name.slice(0, 1);
