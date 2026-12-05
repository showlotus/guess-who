const LEVELS = [
  { id: "easy", name: "初级", count: 30 },
  { id: "medium", name: "中级", count: 45 },
  { id: "hard", name: "高级", count: 60 },
];

const GROUPS = [
  {
    name: "动物",
    categories: [
      ["mammals", "哺乳动物"],
      ["dogs", "狗的品种"],
      ["cats", "猫的品种"],
      ["birds", "鸟类"],
      ["fish", "鱼类"],
      ["crustaceans", "虾蟹"],
      ["sea-animals", "海洋动物"],
      ["bugs", "虫类"],
      ["reptiles", "爬行与两栖动物"],
      ["dinosaurs", "恐龙"],
    ],
  },
  {
    name: "植物",
    categories: [
      ["fruits", "水果"],
      ["vegetables", "蔬菜"],
      ["flowers", "花朵"],
      ["trees", "树木"],
    ],
  },
];

const sheets = window.SPRITE_SHEETS;
const groups = GROUPS.map((group) => ({
  ...group,
  categories: group.categories.filter(([id]) => sheets[id]),
})).filter((group) => group.categories.length > 0);

const board = document.getElementById("board");
const category = document.getElementById("category");
const level = document.getElementById("level");
let current = { category: groups[0].categories[0][0], level: LEVELS[0] };

for (const group of groups) {
  const options = document.createElement("optgroup");
  options.label = group.name;
  for (const [id, name] of group.categories) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = name;
    options.append(option);
  }
  category.append(options);
}

for (const { id, name } of LEVELS) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.level = id;
  button.textContent = name;
  level.append(button);
}

const render = () => {
  const sheet = sheets[current.category];
  const items = sheet.items.slice(0, current.level.count);
  const cards = document.createDocumentFragment();

  board.style.setProperty("--cols", sheet.cols);
  board.style.setProperty("--rows", sheet.rows);
  board.style.setProperty("--sheet", `url("${sheet.image}")`);

  for (const item of items) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.dataset.id = item.id;
    card.setAttribute("aria-pressed", "false");
    card.style.setProperty("--x", item.x);
    card.style.setProperty("--y", item.y);
    card.innerHTML = `<span class="card__img" aria-hidden="true"></span><span class="card__name">${item.name}</span>`;
    cards.append(card);
  }
  board.replaceChildren(cards);

  category.value = current.category;
  for (const button of level.children) {
    button.setAttribute("aria-pressed", button.dataset.level === current.level.id);
  }
};

category.addEventListener("change", () => {
  current.category = category.value;
  render();
});

level.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button) {
    current.level = LEVELS.find(({ id }) => id === button.dataset.level);
    render();
  }
});

board.addEventListener("click", (event) => {
  const card = event.target.closest(".card");
  if (card) {
    card.setAttribute("aria-pressed", card.getAttribute("aria-pressed") !== "true");
  }
});

render();
