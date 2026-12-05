import { createSignal } from "solid-js";
import type { Component } from "solid-js";

interface CardProps {
  name: string;
  no: number;
  x: number;
  y: number;
  bx: string;
  by: string;
  selected: boolean;
  excluding: boolean;
  onSelect: (name: string) => void;
}

const Card: Component<CardProps> = (props) => {
  const [off, setOff] = createSignal(false);

  return (
    <button
      type="button"
      class={["card", { "card--selected": props.selected }]}
      data-id={props.name}
      aria-pressed={off() ? "true" : "false"}
      aria-current={props.selected ? "true" : undefined}
      style={{
        "--x": props.x,
        "--y": props.y,
        "--bx": props.bx,
        "--by": props.by,
      }}
      onClick={() => {
        if (props.excluding) {
          setOff((value) => !value);
          return;
        }
        setOff(false);
        props.onSelect(props.name);
      }}
    >
      <span class="card__no" aria-hidden="true">
        {props.no}
      </span>
      <span class="card__img" aria-hidden="true" />
      <span class="card__name">{props.name}</span>
    </button>
  );
};

export default Card;
