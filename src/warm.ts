const warmed = new Set<string>();

const attach = (rel: "preload" | "prefetch", url: string | undefined, priority?: "high" | "low") => {
  if (!url || warmed.has(url)) return;
  warmed.add(url);
  const link = document.createElement("link");
  link.rel = rel;
  link.as = "image";
  if (priority) link.setAttribute("fetchpriority", priority);
  link.href = url;
  document.head.append(link);
};

export const preload = (url: string | undefined, priority: "high" | "low" = "low") =>
  attach("preload", url, priority);

export const prefetch = (url: string | undefined) => attach("prefetch", url);

export const scheduleIdle = (task: () => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(task, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(task, 1200);
  return () => window.clearTimeout(id);
};
