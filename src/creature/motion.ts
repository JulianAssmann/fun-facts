import { useEffect, useSyncExternalStore } from "react";
import { deviceStorage } from "../storage";

const KEY = "funfacts-creature-motion";
let enabled = deviceStorage.get(KEY) !== false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function setCreatureMotion(value: boolean) {
  if (value === enabled) return;
  enabled = value;
  deviceStorage.set(KEY, value);
  listeners.forEach((listener) => listener());
}

export function useCreatureMotion() {
  return useSyncExternalStore(
    subscribe,
    () => enabled,
    () => true,
  );
}

/** A bounded direction vector: never move a pupil beyond the white around it. */
export function gazeDirection(dx: number, dy: number) {
  const scale = Math.max(28, Math.hypot(dx, dy));
  return { x: dx / scale, y: dy / scale };
}

/** One pointer listener / animation-frame update for all the creatures in the current page. */
export function useCreatureMotionController() {
  const motion = useCreatureMotion();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.creatureMotion = motion ? "on" : "off";
    return () => {
      delete root.dataset.creatureMotion;
    };
  }, [motion]);

  useEffect(() => {
    if (!motion) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let pointer: { x: number; y: number } | null = null;
    let tracked = new Set<SVGSVGElement>();

    const clear = (svg: SVGSVGElement) => {
      svg.removeAttribute("data-tracking");
      svg.style.removeProperty("--gaze-x");
      svg.style.removeProperty("--gaze-y");
    };
    const reset = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      pointer = null;
      tracked.forEach(clear);
      tracked.clear();
    };

    const update = () => {
      frame = 0;
      if (!pointer || reduced.matches) return;
      const next = new Set<SVGSVGElement>();
      // Read geometry first, then write styles. Hidden dialogs and offscreen avatars do no work.
      const modal = document.querySelector("dialog[open]");
      const candidates = (modal ?? document).querySelectorAll<SVGSVGElement>(".creature svg[data-gaze]");
      const visible = [...candidates].flatMap((svg) => {
        const { left, top, width, height, bottom, right } = svg.getBoundingClientRect();
        if (!width || !height || bottom < 0 || top > innerHeight || right < 0 || left > innerWidth) return [];
        const { x, y } = gazeDirection(pointer!.x - left - width / 2, pointer!.y - top - height / 2);
        return [{ svg, x, y }];
      });
      for (const { svg, x, y } of visible) {
        svg.style.setProperty("--gaze-x", x.toFixed(3));
        svg.style.setProperty("--gaze-y", y.toFixed(3));
        svg.dataset.tracking = "";
        next.add(svg);
      }
      tracked.forEach((svg) => {
        if (!next.has(svg)) clear(svg);
      });
      tracked = next;
    };

    const move = (event: PointerEvent) => {
      // No tracking on touch devices or while the player drags a name.
      if (event.pointerType !== "mouse" || event.buttons || reduced.matches) {
        if (pointer) reset();
        return;
      }
      pointer = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(update);
    };
    const leave = (event: PointerEvent) => {
      if (event.relatedTarget === null) reset();
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerout", leave);
    window.addEventListener("pointerdown", reset);
    window.addEventListener("pointercancel", reset);
    window.addEventListener("blur", reset);
    reduced.addEventListener("change", reset);
    return () => {
      reset();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerout", leave);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("pointercancel", reset);
      window.removeEventListener("blur", reset);
      reduced.removeEventListener("change", reset);
    };
  }, [motion]);
}
