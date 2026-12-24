/**
 * 全局按钮水波纹监听：命中 button / .btn / [data-ripple] 时在点击坐标注入水波纹。
 * 在 html[data-motion="lite"] 下自动跳过。
 */

const RIPPLE_SELECTOR = "button, .btn, [data-ripple]";

export function installGlobalRipple(): () => void {
  if (typeof window === "undefined") return () => {};

  const onPointerDown = (event: PointerEvent) => {
    if (event.button > 0) return;
    if (document.documentElement.dataset.motion === "lite") return;

    const target = event.target;
    if (!(target instanceof Element)) return;

    const host = target.closest<HTMLElement>(RIPPLE_SELECTOR);
    if (!host || host.closest("[data-glass-skip]")) return;
    if (host.hasAttribute("disabled") || host.getAttribute("aria-disabled") === "true") return;
    if (host.dataset.noRipple === "true") return;

    const rect = host.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const style = window.getComputedStyle(host);
    if (style.position === "static") host.dataset.fxRipplePosition = "true";
    if (style.position === "static") {
      host.style.position = "relative";
    }
    if (style.overflow !== "hidden") {
      host.dataset.fxRippleHost = "true";
    }

    const size = Math.max(rect.width, rect.height) * 1.9;
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;

    const wave = document.createElement("span");
    wave.className = "fx-ripple-wave";
    wave.setAttribute("aria-hidden", "true");
    wave.setAttribute("data-glass-skip", "");
    wave.style.width = `${size}px`;
    wave.style.height = `${size}px`;
    wave.style.left = `${x}px`;
    wave.style.top = `${y}px`;

    const cleanup = () => {
      window.clearTimeout(timer);
      wave.remove();
      if (host.querySelector(":scope > .fx-ripple-wave")) return;
      delete host.dataset.fxRippleHost;
      if (host.dataset.fxRipplePosition) {
        host.style.removeProperty("position");
        delete host.dataset.fxRipplePosition;
      }
    };
    wave.addEventListener("animationend", cleanup, { once: true });
    const timer = window.setTimeout(cleanup, 650);

    host.appendChild(wave);
  };

  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  return () => {
    window.removeEventListener("pointerdown", onPointerDown);
  };
}
