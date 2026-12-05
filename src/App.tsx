import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import type { Component } from "solid-js";
import Board from "./Board";
import type { Fx } from "./Board";
import { GROUPS, LEVELS, SHEETS } from "./sheets";
import type { Level, Sheet } from "./sheets";

const App: Component = () => {
  const [sheet, setSheet] = createSignal<Sheet>(SHEETS[0]);
  const [level, setLevel] = createSignal<Level>(LEVELS[0]);
  const [round, setRound] = createSignal(0);
  const [picked, setPicked] = createSignal<string | null>(null);
  const [picking, setPicking] = createSignal(false);
  const [open, setOpen] = createSignal(false);
  const [fx, setFx] = createSignal<Fx>("idle");
  const [canceling, setCanceling] = createSignal(false);
  const [photoA, setPhotoA] = createSignal(SHEETS[0].background ?? "");
  const [photoB, setPhotoB] = createSignal("");
  const [bgSlot, setBgSlot] = createSignal<"a" | "b">("a");

  let dropdown: HTMLDivElement | undefined;
  let trigger: HTMLButtonElement | undefined;
  let timers: ReturnType<typeof setTimeout>[] = [];
  let cancelTimer: ReturnType<typeof setTimeout> | undefined;

  const items = createMemo(() => sheet().items.slice(0, level().count));
  const view = createMemo(() => ({ sheet: sheet(), count: level().count, round: round() }));
  const spot = createMemo(() => {
    const name = picked();
    const index = name ? items().indexOf(name) : -1;
    return index < 0 ? null : { name: name!, x: index % sheet().cols, y: Math.floor(index / sheet().cols) };
  });

  const stopFx = () => {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
    setFx("idle");
  };

  const playPickFx = () => {
    stopFx();
    setFx("clear");
    timers.push(setTimeout(() => setFx("deal"), 600));
    timers.push(setTimeout(() => setFx("idle"), 1250));
  };

  const stopCancel = () => {
    clearTimeout(cancelTimer);
    cancelTimer = undefined;
    setCanceling(false);
  };

  const cancelPick = () => {
    if (!picking() || canceling()) return;
    setCanceling(true);
    cancelTimer = setTimeout(() => {
      cancelTimer = undefined;
      setCanceling(false);
      setPicking(false);
    }, 300);
  };

  const chooseCategory = (next: Sheet) => {
    stopFx();
    stopCancel();
    if (next.id !== sheet().id) {
      const slot = bgSlot() === "a" ? "b" : "a";
      if (slot === "a") setPhotoA(next.background ?? "");
      else setPhotoB(next.background ?? "");
      setBgSlot(slot);
    }
    setSheet(next);
    setPicked(null);
    setPicking(false);
    setOpen(false);
  };

  const pickRandom = () => {
    stopFx();
    stopCancel();
    const list = items();
    const pool = list.length > 1 ? list.filter((name) => name !== picked()) : list;
    setPicked(pool[Math.floor(Math.random() * pool.length)]);
    setPicking(false);
  };

  const choose = (name: string) => {
    stopCancel();
    setPicked(name);
    setPicking(false);
    playPickFx();
  };

  const reset = () => {
    stopFx();
    stopCancel();
    setRound((value) => value + 1);
    setPicked(null);
    setPicking(false);
  };

  onSettled(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (picking()) cancelPick();
        setOpen(false);
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (open() && dropdown && !dropdown.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      timers.forEach((id) => clearTimeout(id));
      clearTimeout(cancelTimer);
    };
  });

  return (
    <div
      class="scene"
      data-theme={sheet().id}
      data-bg={bgSlot()}
      style={{
        "--photo-a": photoA() ? `url("${photoA()}")` : "none",
        "--photo-b": photoB() ? `url("${photoB()}")` : "none",
      }}
    >
      <div class="table">
        <div class="table__felt">
          <header class="head">
            <div class="brand">
              <span class="badge" aria-hidden="true">
                {sheet().badge}
              </span>
              <span class="brand__text">
                <h1>猜猜我是谁</h1>
                <p class="brand__sub">双人猜卡片 · 点击卡片排除</p>
              </span>
            </div>
            <div class="controls">
              <div class="field">
                <span class="field__label">分类</span>
                <div
                  class="dropdown"
                  ref={dropdown}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown" && !open()) {
                      event.preventDefault();
                      setOpen(true);
                      queueMicrotask(() =>
                        dropdown?.querySelector<HTMLButtonElement>(".dropdown__option")?.focus(),
                      );
                    }
                    if (event.key === "Escape" && open()) {
                      event.stopPropagation();
                      setOpen(false);
                      trigger?.focus();
                    }
                  }}
                >
                  <button
                    type="button"
                    class="dropdown__trigger"
                    id="category"
                    ref={trigger}
                    data-value={sheet().id}
                    aria-haspopup="listbox"
                    aria-expanded={open() ? "true" : "false"}
                    onClick={() => setOpen((value) => !value)}
                  >
                    <span class="dropdown__badge" aria-hidden="true">
                      {sheet().badge}
                    </span>
                    <span class="dropdown__value">{sheet().name}</span>
                    <span class="dropdown__chevron" aria-hidden="true" />
                  </button>
                  <Show when={open()}>
                    <div class="dropdown__menu" role="listbox" aria-label="分类">
                      <For each={GROUPS}>
                        {(group) => (
                          <>
                            <div class="dropdown__group">{group.name}</div>
                            <For each={group.sheets}>
                              {(item) => (
                                <button
                                  type="button"
                                  class="dropdown__option"
                                  role="option"
                                  data-value={item.id}
                                  data-theme={item.id}
                                  aria-selected={item.id === sheet().id ? "true" : "false"}
                                  onClick={() => chooseCategory(item)}
                                >
                                  <span class="dropdown__badge dropdown__badge--sm" aria-hidden="true">
                                    {item.badge}
                                  </span>
                                  <span class="dropdown__name">{item.name}</span>
                                  <Show when={item.id === sheet().id}>
                                    <span class="dropdown__check" aria-hidden="true">
                                      ✓
                                    </span>
                                  </Show>
                                </button>
                              )}
                            </For>
                          </>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              </div>
              <div class="field">
                <span class="field__label">难度</span>
                <div
                  class="seg"
                  id="level"
                  role="group"
                  aria-label="难度"
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                    event.preventDefault();
                    const index = LEVELS.findIndex((item) => item.id === level().id);
                    const step = event.key === "ArrowRight" ? 1 : -1;
                    const next = LEVELS[(index + step + LEVELS.length) % LEVELS.length];
                    stopFx();
                    setLevel(next);
                    setPicked(null);
                    setPicking(false);
                    event.currentTarget
                      .querySelectorAll<HTMLButtonElement>("[data-level]")
                      [LEVELS.findIndex((item) => item.id === next.id)]?.focus();
                  }}
                >
                  <For each={LEVELS}>
                    {(item) => (
                      <button
                        type="button"
                        data-level={item.id}
                        aria-pressed={item.id === level().id ? "true" : "false"}
                        onClick={() => {
                          stopFx();
                          setLevel(item);
                          setPicked(null);
                          setPicking(false);
                        }}
                      >
                        {item.name}
                      </button>
                    )}
                  </For>
                </div>
              </div>
              <span class="controls__divider" aria-hidden="true" />
              <div class="actions">
                <button type="button" class="action" data-action="random" onClick={pickRandom}>
                  随机
                </button>
                <button
                  type="button"
                  class="action"
                  data-action="manual"
                  aria-pressed={picking() ? "true" : "false"}
                  onClick={() => {
                    if (picking()) {
                      cancelPick();
                      return;
                    }
                    stopFx();
                    setPicking(true);
                  }}
                >
                  自定义
                </button>
                <button type="button" class="action" data-action="reset" onClick={reset}>
                  重置
                </button>
              </div>
            </div>
          </header>
          <section class="draw" aria-live="polite">
            <Show
              when={picking()}
              fallback={
                <Show when={spot()} keyed fallback={<p class="draw__hint">点击「随机」抽一张卡片</p>}>
                  {(current) => (
                    <aside
                      class="pick"
                      style={{
                        "--sheet": `url("${sheet().image}")`,
                        "--cols": sheet().cols,
                        "--rows": sheet().rows,
                        "--x": current.x,
                        "--y": current.y,
                        "--bx":
                          sheet().cols > 1 ? `${(current.x / (sheet().cols - 1)) * 100}%` : "0%",
                        "--by":
                          sheet().rows > 1 ? `${(current.y / (sheet().rows - 1)) * 100}%` : "0%",
                      }}
                    >
                      <span class="card__img" aria-hidden="true" />
                      <span class="pick__text">
                        <span class="pick__label">本次选中</span>
                        <span class="pick__name">{current.name}</span>
                      </span>
                    </aside>
                  )}
                </Show>
              }
            >
              <div class={["draw__panel", { "draw__panel--out": canceling() }]}>
                <p class="draw__prompt">请选择一张卡片</p>
                <button type="button" class="action" data-action="cancel" onClick={cancelPick}>
                  取消
                </button>
              </div>
            </Show>
          </section>
          <Show when={view()} keyed>
            {(current) => (
              <Board
                sheet={current.sheet}
                count={current.count}
                picking={picking()}
                fx={fx()}
                canceling={canceling()}
                onPick={choose}
              />
            )}
          </Show>
        </div>
      </div>
    </div>
  );
};

export default App;
