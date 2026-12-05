import { createMemo, For } from "solid-js";
import type { Component } from "solid-js";
import Card from "./Card";
import type { Sheet } from "./sheets";

interface BoardProps {
  sheet: Sheet;
  count: number;
  selected: string | null;
  excluding: boolean;
  onSelect: (name: string) => void;
}

interface Cell {
  name: string;
  no: number;
  x: number;
  y: number;
  bx: string;
  by: string;
}

const pct = (value: number, total: number) =>
  total > 1 ? `${(value / (total - 1)) * 100}%` : "0%";

const Board: Component<BoardProps> = (props) => {
  const cells = createMemo<Cell[]>(() =>
    props.sheet.items.slice(0, props.count).map((name, index) => {
      const x = index % props.sheet.cols;
      const y = Math.floor(index / props.sheet.cols);
      return {
        name,
        no: index + 1,
        x,
        y,
        bx: pct(x, props.sheet.cols),
        by: pct(y, props.sheet.rows),
      };
    }),
  );

  return (
    <main
      id="board"
      class="board"
      style={{
        "--sheet": `url("${props.sheet.image}")`,
        "--cols": props.sheet.cols,
        "--rows": props.sheet.rows,
      }}
    >
      <For each={cells()}>
        {(cell) => (
          <Card
            name={cell.name}
            no={cell.no}
            x={cell.x}
            y={cell.y}
            bx={cell.bx}
            by={cell.by}
            selected={props.selected === cell.name}
            excluding={props.excluding}
            onSelect={props.onSelect}
          />
        )}
      </For>
    </main>
  );
};

export default Board;
