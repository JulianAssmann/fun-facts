import { Creature } from "../creature/Creature";
import { t } from "../i18n";
import type { Person } from "../session";
import { CrownIcon } from "./icons";
import type { View } from "./view";

const MAX_SHOWN = 24;

/** The creatures at the bottom of the page. */
export function Crew({ view, onEdit }: { view: View; onEdit: () => void }) {
  const { session, phase } = view;
  const shown = (phase === "waiting" ? session.people : session.players).slice(0, MAX_SHOWN);

  return (
    <footer id="foot">
      <div id="crew">
        {shown.map((person) => {
          const { id, isMe, away } = person;
          const ready = phase === "answer" && person.answered;
          return (
            <button
              key={id}
              type="button"
              className={[
                isMe && "me",
                away && "away",
                ready && "ready",
                phase === "answer" && !ready && !person.passed && !away && "ponder",
                phase === "over" && "cheer",
              ]
                .filter(Boolean)
                .join(" ")}
              title={isMe ? t("lookHint") : undefined}
              disabled={!isMe}
              onClick={onEdit}
            >
              <Creature look={person.look} asleep={away} ready={ready} />
              <strong>
                {!isMe && id === view.game.admin && (
                  <span className="crewAdmin" role="img" aria-label={t("admin")} title={t("admin")}>
                    <CrownIcon />
                  </span>
                )}
                {person.name || t("guest")}
              </strong>
              <small>{[isMe && t("you"), status(view, person)].filter(Boolean).join(", ")}</small>
            </button>
          );
        })}
      </div>
    </footer>
  );
}

function status({ phase, game, askerId }: View, { id, away, answered, passed }: Person): string {
  if (phase === "answer" && passed) return t("sitting");
  if (away) return t("away");
  if (phase === "waiting") return t(game.players.includes(id) ? "playing" : "waiting");
  if (phase === "ask") return id === askerId ? t("asking") : "";
  if (phase === "answer") return t(answered ? "ready" : "thinking");
  return "";
}
