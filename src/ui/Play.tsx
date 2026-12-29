import { useState } from "react";
import { modes, packs, localized } from "../game/packs";
import { actualOrder, highlights } from "../game/recap";
import { formatList, formatNumber, t } from "../i18n";
import { Board } from "./Board";
import type { View } from "./view";
import "./play.css";

export function Options({ view: { game, session } }: { view: View }) {
  return (
    <div className="gameOptions">
      <label>
        {t("mode")}
        <select
          id="mode"
          value={game.mode}
          onChange={(e) => session.configure({ ...game, mode: modes[e.target.selectedIndex]! })}
        >
          {modes.map((m) => (
            <option key={m} value={m}>
              {t(m)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("pack")}
        <select
          id="pack"
          value={game.pack}
          onChange={(e) => session.configure({ ...game, pack: packs[e.target.selectedIndex]! })}
        >
          {packs.map((p) => (
            <option key={p} value={p}>
              {t(p)}
            </option>
          ))}
        </select>
      </label>
      <small>{t(`${game.mode}Help`)}</small>
      <label className="check">
        <input
          type="checkbox"
          checked={game.moderated}
          onChange={() => session.configure({ ...game, moderated: !game.moderated })}
        />
        {t("moderated")}
      </label>
    </div>
  );
}

function Simultaneous({ view: { game, session, iAsk } }: { view: View }) {
  const [value, setValue] = useState(50);
  const mine = game.entries[session.me];
  const missing = game.order.filter((id) => game.entries[id]?.estimate === undefined);
  return (
    <section className="challenge">
      {mine && mine.estimate === undefined ? (
        <>
          <label>
            {t("estimate")}
            <strong>{value}</strong>
            <input
              aria-label={t("estimate")}
              type="range"
              min="0"
              max="100"
              value={value}
              onChange={(e) => setValue(+e.target.value)}
            />
          </label>
          <div className="ends">
            <span>{t("least")}</span>
            <span>{t("most")}</span>
          </div>
          <button className="commit big" onClick={() => session.estimate(value)}>
            {t("estimateSave")}
          </button>
        </>
      ) : (
        <p>{t("estimateWait")}</p>
      )}
      <p role="status">{t("estimateReady", { n: game.order.length - missing.length, all: game.order.length })}</p>
      {(iAsk || session.isAdmin) && missing.length > 0 && missing.every(session.gone) && (
        <button className="link" onClick={() => session.finish()}>
          {t("estimateSkip")}
        </button>
      )}
    </section>
  );
}

export function PlayBoard({ view }: { view: View }) {
  const [actual, toggle] = useState(false);
  const { session, game, turnId, turnName, reveal } = view;
  if (game.phase === "place" && game.mode === "parallel") return <Simultaneous view={view} />;
  const done = reveal?.stage === "done";
  const sorted =
    actual && done && reveal
      ? {
          ...view,
          game: { ...game, line: actualOrder(game) },
          reveal: { ...reveal, outliers: new Set<string>(), counted: new Set<string>() },
        }
      : view;
  return (
    <>
      {game.mode === "predict" &&
        game.phase === "place" &&
        turnId &&
        !view.myTurn &&
        game.line.length > 0 &&
        game.entries[session.me] && (
          <section className="picks">
            <strong>{t("guess", { name: turnName })}</strong>
            <div>
              {Array.from({ length: game.line.length + 1 }, (_, i) => (
                <button key={i} aria-pressed={session.picks[turnId] === i} onClick={() => session.predict(turnId, i)}>
                  {i + 1}
                </button>
              ))}
            </div>
          </section>
        )}
      {done && game.line.length > 1 && (
        <button className="link compareOrder" aria-pressed={actual} onClick={() => toggle(!actual)}>
          {t(actual ? "ours" : "actual")}
        </button>
      )}
      <Board view={sorted} />
    </>
  );
}

function download(view: View) {
  const text = [
    "Fun Facts",
    t("finalScore", { points: view.points, max: view.maxPoints }),
    ...view.results.map(
      ({ size, scored }, i) => t("round", { i: i + 1, total: view.results.length }) + " · " + scored + "/" + size,
    ),
  ].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  a.download = "fun-facts.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Recap({ view }: { view: View }) {
  const { game, session } = view;
  const rounds = session.memories;
  const { surprise, match, winner, pair } = highlights(rounds);
  const best = rounds
    .map((r) => r.game)
    .filter((g) => g.line.length > 1)
    .sort((a, b) => b.history.at(-1)![0] / b.line.length - a.history.at(-1)![0] / a.line.length)[0];
  return (
    <section className="summary">
      <h2 className="big">{t("recap")}</h2>
      <p>
        ⭐ {t("perfectCount")} ·{" "}
        <strong>
          {game.history.filter(([a, b]) => b && a === b).length} / {game.history.length}
        </strong>
      </p>
      {best && (
        <p>
          🏆 {t("bestRound")}
          <strong>{localized(best.idea, best.question)}</strong>
        </p>
      )}
      {surprise && (
        <p>
          🤯 {t("surprise")}
          <strong>
            {surprise.name} · {formatNumber(surprise.value)}
          </strong>
          {surprise.question}
        </p>
      )}
      {match.count > 1 && (
        <p>
          🤝 {t("matching")}
          <strong>
            {formatList(match.names)} · {formatNumber(match.value)}
          </strong>
        </p>
      )}
      {winner && (
        <p>
          🎯 {t("forecast")}
          <strong>
            {winner.name} · {winner.hits}
          </strong>
        </p>
      )}
      {pair.length > 0 && (
        <p>
          💛 {t("pair")}
          <strong>{formatList(pair)}</strong>
        </p>
      )}
      {rounds.map(({ game: g }) => (
        <details key={g.questionNo}>
          <summary>
            {t("reviewRound", { n: g.history.length })} · {g.history.at(-1)?.slice(0, 2).join(" / ")}
          </summary>
          <p>{localized(g.idea, g.question)}</p>
          <ol>
            {g.line.map((id) => (
              <li key={id}>
                {g.entries[id]!.name} · {formatNumber(g.entries[id]!.answer!)}
              </li>
            ))}
          </ol>
        </details>
      ))}
      <button className="link" onClick={() => download(view)}>
        {t("exportScore")}
      </button>
      {session.isAdmin && session.players.length >= 2 && (
        <button className="commit big" onClick={() => session.rematch()}>
          {t("rematch")}
        </button>
      )}
    </section>
  );
}
