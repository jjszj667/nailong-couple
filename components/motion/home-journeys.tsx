"use client";

import { useEffect } from "react";

type Stop = { box: DOMRect; surface?: DOMRect; color?: string };
type Visit = { entry: string; key: string; from: string; to: string; hash: string; scroll: number; strip: number };

function marker(element: Element) {
  return element.querySelector("[data-journey-mark], .nailong-art") ?? element.querySelector("svg") ?? element;
}

function stop(element: Element): Stop {
  const surface = element.closest(".explore-tile, .feature-hero");
  return {
    box: marker(element).getBoundingClientRect(),
    surface: surface?.getBoundingClientRect(),
    color: surface ? getComputedStyle(surface).getPropertyValue("--scene") : undefined,
  };
}

// Move a visual copy above clipped cards. Links, focus, scrolling and browser
// history stay native, including when the server streams a loading screen first.
function fly(layer: HTMLElement, from: DOMRect, to: DOMRect, duration: number, fade: boolean) {
  if (!to.width || !to.height || !from.width || !from.height) return;
  Object.assign(layer.style, {
    position: "fixed", left: to.left + "px", top: to.top + "px", width: to.width + "px",
    height: to.height + "px", zIndex: "45", transformOrigin: "0 0", pointerEvents: "none",
  });
  layer.classList.add("journey-flight");
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  const initial = `translate(${from.left-to.left}px,${from.top-to.top}px) scale(${from.width/to.width},${from.height/to.height})`;
  const animation = layer.animate([
    { transform: initial, opacity: fade ? .7 : 1 },
    { transform: "none", opacity: fade ? 0 : 1 },
  ], { duration, easing: "cubic-bezier(.22,.78,.18,1)" });
  animation.finished.then(() => layer.remove(), () => layer.remove());
  return animation;
}

function picture(element: Element) {
  const image = element instanceof HTMLImageElement ? element : element.querySelector("img");
  const paint = document.createElement("div");
  const style = getComputedStyle(element);
  paint.style.borderRadius = style.borderRadius;
  paint.style.overflow = "hidden";
  if (image) {
    const copy = document.createElement("img");
    copy.src = image.currentSrc || image.src;
    Object.assign(copy.style, { width: "100%", height: "100%", objectFit: getComputedStyle(image).objectFit });
    paint.append(copy);
  } else if (style.backgroundImage !== "none") {
    Object.assign(paint.style, { backgroundImage: style.backgroundImage, backgroundSize: style.backgroundSize,
      backgroundPosition: style.backgroundPosition, backgroundRepeat: "no-repeat" });
  } else if (element instanceof SVGElement) {
    const icon = element.cloneNode(true) as SVGElement;
    icon.style.width = icon.style.height = "100%";
    paint.style.color = style.color;
    paint.append(icon);
  } else {
    paint.textContent = element.getAttribute("aria-label") ?? element.textContent;
    Object.assign(paint.style, { font: style.font, color: style.color, whiteSpace: "nowrap" });
  }
  return paint;
}

export function HomeJourneys() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const path = () => location.pathname + location.search;
    let visit: Visit | undefined;
    let cancelWait = () => {};
    let endFlight = () => {};
    function reset() { cancelWait(); endFlight(); }

    function arrive(trip: Visit, origin: Stop, returning: boolean) {
      const targetPath = returning ? trip.from : trip.to;
      const selector = returning ? `[data-entry="${CSS.escape(trip.entry)}"]` : `[data-arrival="${CSS.escape(trip.key)}"]`;
      let frame = 0;
      let restored = false;
      let anchored = false;
      let lastScroll: number | undefined;
      function find() {
        frame = 0;
        if (path() !== targetPath) return;
        if (returning && trip.from.split("?")[0] === "/" && !document.querySelector(".home-page")) return;
        const target = document.querySelector<HTMLElement>(selector);
        if (!target?.getClientRects().length) return;
        if (!returning && trip.hash && !anchored) {
          if (location.hash !== trip.hash) return;
          // A streamed layout can grow after the browser's first fragment scroll.
          target.scrollIntoView({ block: "start", behavior: "instant" });
          anchored = true;
          schedule();
          return;
        }
        if (returning && !restored) {
          const strip = target.closest(".explore-grid");
          if (strip) strip.scrollLeft = trip.strip;
          window.scrollTo({ top: trip.scroll, behavior: "instant" });
          restored = true;
        }
        if (reduced.matches || document.documentElement.dataset.motion === "lite") { cancelWait(); return; }
        if (lastScroll !== scrollY) { lastScroll = scrollY; schedule(); return; }
        const node = marker(target.closest("[data-journey-card]") ?? target);
        const landing = stop(target.closest("[data-journey-card]") ?? target);
        if (landing.box.bottom < 0 || landing.box.top >= innerHeight || !landing.box.width) return;
        cancelWait();
        const animations: Animation[] = [];
        const duration = trip.key === "checkin" ? 280 : 420;
        if (!returning && trip.key === "mood") {
          document.querySelectorAll("#mood .mood-option").forEach((button, index) => animations.push(button.animate(
            [{ translate: "0 8px", opacity: .65 }, { translate: "0 0", opacity: 1 }],
            { duration: 235, delay: index * 24, fill: "backwards" },
          )));
        }
        if (origin.surface && landing.surface && landing.color) {
          const wash = document.createElement("div");
          Object.assign(wash.style, { backgroundColor: landing.color, borderRadius: "26px" });
          const animation = fly(wash, origin.surface, landing.surface, duration, true);
          if (animation) animations.push(animation);
        }
        const movement = fly(picture(node), origin.box, landing.box, duration, false);
        if (!movement) return;
        animations.push(movement);
        node.classList.add("journey-in-flight");
        const finish = () => node.classList.remove("journey-in-flight");
        movement.finished.then(finish, finish);
        endFlight = () => { animations.forEach(a => a.cancel()); finish(); };
      }
      function schedule() { if (!frame) frame = requestAnimationFrame(find); }
      const observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("hashchange", schedule);
      const timer = window.setTimeout(() => cancelWait(), 10000);
      cancelWait = () => { observer.disconnect(); window.removeEventListener("scroll", schedule); window.removeEventListener("hashchange", schedule); clearTimeout(timer); cancelAnimationFrame(frame); cancelWait = () => {}; };
      schedule();
    }

    function click(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === "_blank") return;
      reset();
      const url = new URL(link.href);
      const key = link.dataset.journey;
      if (url.origin !== location.origin) return;
      if (visit && location.pathname !== "/" && path() === visit.to && url.pathname + url.search === visit.from) {
        const source = document.querySelector(`[data-arrival="${CSS.escape(visit.key)}"]`);
        if (source) arrive(visit, stop(source), true);
        return;
      }
      if (!key) return;
      if (location.pathname !== "/" && key !== "mood") return;
      if (!link.dataset.entry) return;
      const trip = { entry: link.dataset.entry, key, from: path(), to: url.pathname + url.search, hash: url.hash, scroll: scrollY, strip: link.closest(".explore-grid")?.scrollLeft ?? 0 };
      if (trip.from !== trip.to) visit = trip;
      arrive(trip, stop(link.closest("[data-journey-card]") ?? link), false);
    }
    function pop() {
      reset();
      if (!visit) return;
      const returning = path() === visit.from;
      if (!returning && path() !== visit.to) return;
      const selector = returning ? `[data-arrival="${CSS.escape(visit.key)}"]` : `[data-entry="${CSS.escape(visit.entry)}"]`;
      const source = document.querySelector(selector);
      if (source) arrive(visit, stop(source.closest("[data-journey-card]") ?? source), returning);
    }
    document.addEventListener("click", click, true);
    window.addEventListener("pointerdown", reset, { passive: true });
    window.addEventListener("wheel", reset, { passive: true });
    window.addEventListener("popstate", pop);
    window.addEventListener("niwa-motion-change", reset);
    reduced.addEventListener("change", reset);
    return () => {
      reset();
      document.removeEventListener("click", click, true);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("wheel", reset);
      window.removeEventListener("popstate", pop);
      window.removeEventListener("niwa-motion-change", reset);
      reduced.removeEventListener("change", reset);
    };
  }, []);
  return null;
}
