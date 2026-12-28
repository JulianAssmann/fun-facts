import { t } from "../i18n";
import { AnswerForm } from "./AnswerForm";
import { AskForm } from "./AskForm";
import { RoundPicker } from "./RoundPicker";
import type { View } from "./view";

/** The white card: progress, the question, and what to fill in. */
export function Card({ view }: { view: View }) {
  const { session, phase, game } = view;
  const inGame = phase !== "lobby" && phase !== "waiting";
  const hasQuestion = phase === "answer" || phase === "place" || phase === "adjust" || phase === "reveal";
  const canSetRounds = session.isAdmin && (phase === "lobby" || phase === "ask");

  return (
    <section id="card">
      <div id="top">
        <span id="round">{roundText(view)}</span>
        <span id="score">{inGame && t("score", { points: view.points })}</span>
      </div>
      {inGame && <Progress view={view} />}
      {hasQuestion && <p id="by">{view.iAsk ? t("questionMine") : t("questionFrom", { name: view.askerName })}</p>}
      <p id="q" className="big">
        {title(view)}
      </p>
      {phase === "ask" && view.iAsk && <AskForm key={game.questionNo} session={session} />}
      {canSetRounds && <RoundPicker view={view} />}
      {phase === "answer" && <AnswerForm key={game.questionNo} session={session} />}
    </section>
  );
}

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
      return view.game.question;
  }
}

/** One bar per round, filled by the share of names in the right place. */
function Progress({ view: { rounds, history, phase } }: { view: View }) {
  return (
    <div id="dots" aria-hidden="true">
      {Array.from({ length: rounds }, (_, i) => {
        const result = history[i];
        if (!result) return <i key={i} className={i === history.length && phase !== "over" ? "now" : ""} />;
        const [scored, size] = result;
        const share = size ? (100 * scored) / size : 0;
        return <i key={i} style={{ background: `linear-gradient(90deg, var(--good) ${share}%, var(--bad) 0)` }} />;
      })}
    </div>
  );
}
