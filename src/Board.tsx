import { createMemo, createSignal, For, onSettled } from "solid-js";
import type { Component } from "solid-js";
import Card from "./Card";
import type { Sheet } from "./sheets";

export type Fx = "idle" | "clear" | "deal";

interface BoardProps {
  sheet: Sheet;
  count: number;
  picking: boolean;
  fx: Fx;
  canceling: boolean;
  onPick: (name: string) => void;
}

interface Cell {
  name: string;
  x: number;
  y: number;
  bx: string;
  by: string;
}

const pct = (value: number, total: number) =>
  total > 1 ? `${(value / (total - 1)) * 100}%` : "0%";

const Board: Component<BoardProps> = (props) => {
  const query = window.matchMedia("(max-width: 599px)");
  const [perRow, setPerRow] = createSignal(query.matches ? 3 : 5);

  onSettled(() => {
    const update = () => setPerRow(query.matches ? 3 : 5);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  });

  const cells = createMemo<Cell[]>(() => {
    const names = props.sheet.items.slice(0, props.count);
    const order = names.map((_, index) => index);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order.map((index) => {
      const name = names[index];
      const x = index % props.sheet.cols;
      const y = Math.floor(index / props.sheet.cols);
      return {
        name,
        x,
        y,
        bx: pct(x, props.sheet.cols),
        by: pct(y, props.sheet.rows),
      };
    });
  });

  const cards = createMemo(() => {
    const list = cells();
    const cols = perRow();
    const rows = Math.max(1, Math.ceil(list.length / cols));
    const cx = (cols - 1) / 2;
    const cy = (rows - 1) / 2;
    const raw = list.map((cell, index) => {
      const dx = (index % cols) - cx;
      const dy = Math.floor(index / cols) - cy;
      return { cell, dx, dy, dist: Math.hypot(dx, dy) };
    });
    const max = Math.max(1e-6, ...raw.map((item) => item.dist));
    return raw.map(({ cell, dx, dy, dist }) => ({
      ...cell,
      d: dist / max,
      dx: cx ? dx / cx : 0,
      dy: cy ? dy / cy : 0,
    }));
  });

  return (
    <main
      id="board"
      class={[
        "board",
        {
          "board--clearing": props.fx === "clear",
          "board--dealing": props.fx === "deal",
          "board--canceling": props.canceling,
          "board--busy": props.fx !== "idle" || props.canceling,
        },
      ]}
      style={{
        "--sheet": `url("${props.sheet.image}")`,
        "--cols": props.sheet.cols,
        "--rows": props.sheet.rows,
      }}
    >
      <For each={cards()}>
        {(cell) => (
          <Card
            name={cell.name}
            x={cell.x}
            y={cell.y}
            bx={cell.bx}
            by={cell.by}
            d={cell.d}
            dx={cell.dx}
            dy={cell.dy}
            picking={props.picking && !props.canceling}
            onPick={props.onPick}
          />
        )}
      </For>
    </main>
  );
};

export default Board;
