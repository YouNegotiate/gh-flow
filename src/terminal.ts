import type { CliRenderer } from "@opentui/core";

type RepaintRenderer = Pick<
  CliRenderer,
  "isDestroyed" | "on" | "off" | "requestRender"
>;

export function requestFullRepaint(renderer: RepaintRenderer): void {
  if (renderer.isDestroyed) return;

  // Terminal-level commands such as macOS Cmd+K can erase the alternate
  // screen without notifying the process. OpenTUI 0.4.5 already owns a safe
  // full-frame flag for resize/resume recovery, but does not expose it yet.
  // Keep this compatibility shim isolated here while that dependency is
  // pinned, instead of corrupting its double-buffered render surfaces.
  (
    renderer as RepaintRenderer & { forceFullRepaintRequested: boolean }
  ).forceFullRepaintRequested = true;
  renderer.requestRender();
}

export function installTerminalRepaintRecovery(
  renderer: RepaintRenderer,
  intervalMs = 1_500,
): () => void {
  const repaint = () => void requestFullRepaint(renderer);
  const timer = setInterval(repaint, intervalMs);

  renderer.on("focus", repaint);
  process.on("SIGCONT", repaint);

  return () => {
    clearInterval(timer);
    renderer.off("focus", repaint);
    process.off("SIGCONT", repaint);
  };
}
