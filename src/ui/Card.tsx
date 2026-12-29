import { Options } from "./Play";
import { localized } from "../game/packs";
import { t } from "../i18n";
import { AnswerForm } from "./AnswerForm";
import { AskForm } from "./AskForm";
import { RoundPicker } from "./RoundPicker";
import type { View } from "./view";

/** The white card: progress, the question, and what to fill in. */
export function Card({ view }: { view: View }) {
  const { session, phase, game } = view;
  const text = title(view);
  const inGame = phase !== "lobby" && phase !== "waiting";
  const hasQuestion = phase === "answer" || phase === "place" || phase === "adjust" || phase === "reveal";
  const canSetRounds = session.isAdmin && (phase === "lobby" || phase === "ask");

  return (
    <section id="card">
      <div id="top">
        <span id="round">{roundText(view)}</span>
        {/* A new key replays the animation whenever the score changes. */}
        <span id="score" key={view.points} className={view.points ? "bump" : ""}>
          {inGame && t("score", { points: view.points })}
        </span>
      </div>
      {inGame && <Progress view={view} />}
      {hasQuestion && <p id="by">{view.iAsk ? t("questionMine") : t("questionFrom", { name: view.askerName })}</p>}
      <p id="q" className={titleSize(text)} key={text}>
        {text}
      </p>
      {phase === "ask" && view.iAsk && <AskForm key={game.questionNo} session={session} />}
      {canSetRounds && <RoundPicker view={view} />}
      {session.isAdmin && phase === "lobby" && session.players.length > 1 && <Options view={view} />}
      {session.canAnswer && <AnswerForm key={game.questionNo} session={session} />}
    </section>
  );
}

/** Long questions get smaller type, and very long ones plain text. */
const titleSize = ({ length }: string) => (length > 260 ? "text" : length > 110 ? "big long" : "big");

function roundText({ phase, game, rounds }: View) {
  if (phase === "lobby") return t("lobby");
  if (phase === "waiting") return t("closed");
  if (phase === "over") return t("gameOver");
  const current = game.history.length + (phase === "reveal" ? 0 : 1);
  return t("round", { i: Math.min(rounds, current), total: rounds });
}

function title(view: View) {
  switch (view.phase) {
    case "lobby":
      return t("lobbyTitle");
    case "waiting":
      return t(view.session.players.length ? "lateTitle" : "lateEmptyTitle");
    case "over":
      return t("finalScore", { points: view.points, max: view.maxPoints });
    case "ask":
      return view.iAsk ? t("askTitle") : t("askOther", { name: view.askerName });
    default:
      return localized(view.game.idea, view.game.question);
  }
}

/** One bar per round: green for names in the right place, red for the others. */
function Progress({ view: { rounds, results, phase } }: { view: View }) {
  const playing = phase === "over" ? -1 : results.length - (phase === "reveal" ? 1 : 0);
  return (
    <div id="dots" aria-hidden="true">
      {Array.from({ length: rounds }, (_, i) => {
        const { scored, missed, size } = results[i] ?? { scored: 0, missed: 0, size: 1 };
        const width = (names: number) => ({ width: size ? `${(100 * names) / size}%` : "0" });
        return (
          <i key={i} className={i === playing ? "now" : ""}>
            <b className="good" style={width(scored)} />
            <b className="bad" style={width(missed)} />
          </i>
        );
      })}
    </div>
  );
}
