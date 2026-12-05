import { defineConfig } from "vite";
import solid from "@solidjs/vite-plugin";

export default defineConfig(({ command }) => ({
  base: command === "build" ? "./" : "/",
  plugins: [solid()],
}));
