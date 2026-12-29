import { MAX_ROUNDS } from "../game/state";
import { t } from "../i18n";
import type { View } from "./view";

export function RoundPicker({ view: { session, game, rounds } }: { view: View }) {
  const started = game.history.length > 0;
  const automatic = !game.chosenRounds && !started;
  const count = session.players.length;

  // Show the default while waiting. The controls become useful once a second player joins.
  if (game.phase === "lobby" && count < 2) return <span id="many">{t("rounds", { n: rounds })}</span>;

  return (
    <div id="len">
      <button
        id="less"
        type="button"
        aria-label={t("roundsFewer")}
        disabled={rounds <= game.history.length + 1}
        onClick={() => session.setRounds(rounds - 1)}
      >
        −
      </button>
      <strong id="many" aria-live="polite">
        {t("rounds", { n: rounds })}
      </strong>
      <button
        id="more"
        type="button"
        aria-label={t("roundsMore")}
        disabled={rounds >= MAX_ROUNDS}
        onClick={() => session.setRounds(rounds + 1)}
      >
        +
      </button>
      {automatic && <span id="how">{count > 1 ? t("roundsAutoFor", { n: count }) : t("roundsAdapt")}</span>}
      {!automatic && !started && (
        <button id="auto" type="button" className="link" onClick={() => session.setRounds(0)}>
          {t("roundsAuto")}
        </button>
      )}
    </div>
  );
}
