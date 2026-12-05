import { createSignal } from "solid-js";
import type { Component } from "solid-js";

interface CardProps {
  name: string;
  x: number;
  y: number;
  bx: string;
  by: string;
  d: number;
  dx: number;
  dy: number;
  picking: boolean;
  onPick: (name: string) => void;
}

const Card: Component<CardProps> = (props) => {
  const [off, setOff] = createSignal(false);

  return (
    <button
      type="button"
      class={["card", { "card--pickable": props.picking }]}
      data-id={props.name}
      aria-pressed={off() ? "true" : "false"}
      style={{
        "--x": props.x,
        "--y": props.y,
        "--bx": props.bx,
        "--by": props.by,
        "--d": props.d,
        "--dx": props.dx,
        "--dy": props.dy,
      }}
      onClick={() => {
        if (props.picking) {
          setOff(false);
          props.onPick(props.name);
          return;
        }
        setOff((value) => !value);
      }}
    >
      <span class="card__img" aria-hidden="true" />
      <span class="card__name">{props.name}</span>
    </button>
  );
};

export default Card;
