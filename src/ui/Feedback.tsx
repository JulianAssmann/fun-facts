import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import type { RoomAccess } from "../net/access";
import { reactions } from "../session";
import { deviceStorage, recordFrom } from "../storage";
import type { View } from "./view";
import "./feedback.css";

const key = "funfacts-effects";
function preferences() {
  const values = recordFrom(deviceStorage.get(key));
  return { sounds: values.sounds === true, buzz: values.buzz === true, emojis: values.emojis !== false };
}

// A short, filtered noise burst for a card flipping over.
function flip(ctx: AudioContext) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.075), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() - 0.5) * 0.24 * (1 - i / samples.length) ** 3;
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = 1650;
  source.buffer = buffer;
  source.connect(filter).connect(ctx.destination);
  source.start();
}

export function useFeedback({ myTurn, reveal }: View) {
  const [values, set] = useState(preferences);
  const audio = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (!values.sounds || typeof AudioContext === "undefined") return;
    const unlock = () => {
      try {
        const ctx = (audio.current ??= new AudioContext());
        void ctx.resume().catch(() => {});
      } catch {
        /* Some embedded browsers block Web Audio. */
      }
    };
    document.addEventListener("click", unlock);
    return () => {
      document.removeEventListener("click", unlock);
      void audio.current?.close();
      audio.current = null;
    };
  }, [values.sounds]);
  const shown = reveal?.shown.size ?? 0;
  const points = reveal?.counted.size ?? 0;
  useEffect(() => {
    if (document.hidden || !(myTurn || shown || points)) return;
    if (audio.current?.state === "running") flip(audio.current);
    if (values.buzz) navigator.vibrate?.(myTurn ? 60 : 20);
  }, [myTurn, shown, points, values.buzz]);
  function toggle(option: keyof typeof values) {
    const next = { ...values, [option]: !values[option] };
    if (option === "sounds" && next.sounds) {
      try {
        const ctx = (audio.current ??= new AudioContext());
        void ctx
          .resume()
          .then(() => flip(ctx))
          .catch(() => {});
      } catch {
        return;
      }
    }
    if (option === "buzz" && next.buzz) navigator.vibrate?.(40);
    deviceStorage.set(key, next);
    set(next);
  }
  return { ...values, toggle };
}
export function Feedback({
  access,
  feedback,
}: {
  access: RoomAccess | undefined;
  feedback: ReturnType<typeof useFeedback>;
}) {
  const url = access && new URL(access.link);
  url?.searchParams.set("screen", "1");
  return (
    <div className="extras">
      {url && (
        <a href={url.href} target="_blank" rel="noopener noreferrer">
          {t("tvLink")}
        </a>
      )}
      <details>
        <summary>{t("effects")}</summary>
        {(["emojis", "sounds", "buzz"] as const).map((option) => {
          if (
            (option === "buzz" && !("vibrate" in navigator)) ||
            (option === "sounds" && typeof AudioContext === "undefined")
          )
            return null;
          return (
            <label key={option}>
              <input type="checkbox" checked={feedback[option]} onChange={() => feedback.toggle(option)} />
              {t(option)}
            </label>
          );
        })}
      </details>
    </div>
  );
}
export function Cheers({ view }: { view: View }) {
  const cheers = view.session.cheers;
  return cheers.length ? (
    <div className="cheers" role="status">
      {cheers.map(({ id, target, icon }) => (
        <span key={id}>
          {icon} {view.nameOf(target)}
        </span>
      ))}
    </div>
  ) : null;
}
export function ReactBar({ view }: { view: View }) {
  const target = [...(view.reveal?.shown ?? [])].at(-1);
  if (!target) return null;
  return (
    <div className="reactBar">
      <strong>{t("respond", { name: view.nameOf(target) })}</strong>
      <div>
        {reactions.map((icon) => (
          <button type="button" disabled={view.session.reacting} key={icon} onClick={() => view.session.react(icon)}>
            {icon}
          </button>
        ))}
      </div>
      <Cheers view={view} />
    </div>
  );
}
