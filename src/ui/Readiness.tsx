import { useEffect, useState } from "react";
import { t } from "../i18n";
import type { View } from "./view";
import "./readiness.css";

export function Readiness({ view }: { view: View }) {
  const { session, game, answeredCount, missing, iAsk, askerGone } = view;
  const [left, count] = useState(4);
  const ready = answeredCount >= 2 && !missing.length && session.isSynced;
  const leads = iAsk || (askerGone && session.isAdmin);
  useEffect(() => {
    if (!ready) {
      count(4);
      return;
    }
    if (!left) {
      if (leads) session.startLineUp();
      return;
    }
    const timeout = setTimeout(() => count(left - 1), 1000);
    return () => clearTimeout(timeout);
  }, [ready, leads, left, session]);
  return (
    <div className="readiness">
      <div role="status">
        {ready && left ? t("begins", { n: left }) : t("readyCount", { n: answeredCount, all: game.players.length })}
      </div>
      <progress value={answeredCount} max={game.players.length} aria-label={t("ready")} />
      <button className="link" onClick={() => session.sitOut()}>
        {t(session.passed ? "resumePlay" : "sitOut")}
      </button>
    </div>
  );
}
