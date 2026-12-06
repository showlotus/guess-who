import { render } from "@solidjs/web";
import "./index.css";
import App from "./App";
import { SHEETS } from "./sheets";
import { preload } from "./warm";

const first = SHEETS[0];
preload(first.image, "high");
preload(first.background, "low");

render(() => <App />, document.getElementById("root")!);
