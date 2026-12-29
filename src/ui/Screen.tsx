import { QRCodeSVG } from "qrcode.react";
import { Creature } from "../creature/Creature";
import { localized } from "../game/packs";
import { restOfLine } from "../game/state";
import { currentLanguage, languages, setLanguage, formatNumber, t } from "../i18n";
import type { RoomAccess } from "../net/access";
import { Cheers } from "./Feedback";
import { hint } from "./hint";
import type { View } from "./view";
import "./screen.css";

function Invite({ access }: { access: RoomAccess }) {
  const url = new URL(access.link);
  url.searchParams.delete("screen");
  return (
    <div className="tvInvite">
      <QRCodeSVG value={url.href} size={300} marginSize={4} title={t("tvJoin")} />
      <strong>{access.code}</strong>
      <div>{t("tvJoin")}</div>
      {access.isLocked && (
        <button className="link" onClick={() => access.forgetPassword()}>
          {t("aloneLocked")}
        </button>
      )}
    </div>
  );
}

function Gallery({ view }: { view: View }) {
  const { game, session } = view;
  const everyone = game.players.length ? game.players : session.players.map((p) => p.id);
  const estimating = game.phase === "place";
  const roster = estimating ? game.order : everyone;
  const ready = roster.filter((id) =>
    estimating ? game.entries[id]?.estimate !== undefined : session.players.some((p) => p.id === id && p.answered),
  );
  return (
    <div className="gallery">
      <h2 className="big">
        {game.phase === "lobby"
          ? t("tvReady")
          : game.phase === "ask"
            ? t("askOther", { name: view.askerName })
            : game.phase === "over"
              ? t("finalScore", { points: view.points, max: view.maxPoints })
              : localized(game.idea, game.question)}
      </h2>
      <p>
        {game.phase === "lobby"
          ? t("playersHere", { n: roster.length })
          : game.phase === "over"
            ? hint({ ...view, phase: "over" })
            : game.phase === "ask"
              ? t("tvPlay")
              : t(estimating ? "estimateReady" : "readyCount", { n: ready.length, all: roster.length })}
      </p>
      <div className={"tvCrew" + (roster.length > 6 ? " crowded" : "")}>
        {roster.map((id) => {
          const player = session.players.find((p) => p.id === id);
          const waiting = game.phase === "answer" && !ready.includes(id) && !player?.passed;
          return (
            <div key={id} className={waiting ? "ponder" : game.phase === "over" ? "celebrate" : ""}>
              <Creature
                look={player?.look ?? game.entries[id]?.look ?? 0}
                asleep={!player || player.away}
                ready={ready.includes(id)}
                outlined
              />
              <strong>{view.nameOf(id)}</strong>
              {player?.passed && game.phase === "answer" && <small>{t("sitting")}</small>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Line({ view }: { view: View }) {
  const { game, session, reveal, turnId, turnName } = view;
  const line = restOfLine(game);
  const preview = session.people.find((p) => p.id === turnId)?.preview;
  if (turnId && preview?.version === game.version && Number.isInteger(preview.index))
    line.splice(preview.index, 0, turnId);
  return (
    <>
      <div className="tvQuestion">
        <strong>{t("questionFrom", { name: view.askerName })}</strong>
        <h2 className="big">{localized(game.idea, game.question)}</h2>
        <p>
          {game.phase === "reveal"
            ? hint({ ...view, phase: "reveal" })
            : t(game.phase === "adjust" ? "lastOther" : "turnOther", { name: turnName })}
        </p>
      </div>
      <div className={"tvLine" + (line.length > 7 ? " crowded" : "")}>
        <strong>{t("most")}</strong>
        {line.map((id) => {
          const entry = game.entries[id]!;
          const good = reveal?.counted.has(id),
            bad = reveal?.outliers.has(id);
          return (
            <div key={id} className={turnId === id ? "moving" : good ? "hit" : bad ? "miss" : ""}>
              <Creature look={entry.look} />
              <strong>{entry.name}</strong>
              <span>{good ? "✓" : bad ? "×" : ""}</span>
              <b>{reveal?.shown.has(id) ? formatNumber(entry.answer!) : "?"}</b>
            </div>
          );
        })}
        <strong>{t("least")}</strong>
      </div>
      <Cheers view={view} />
    </>
  );
}

export function Screen({ access, view }: { access: RoomAccess; view: View }) {
  const { game, session, rounds } = view;
  const lobby = game.phase === "lobby";
  const board =
    game.phase === "adjust" || game.phase === "reveal" || (game.phase === "place" && game.mode !== "parallel");
  return (
    <div role="main" className="screen">
      <div className="tvBar">
        <h1>Fun Facts</h1>
        {game.admin && (
          <span className="tvAdmin" role="status">
            {t("admin")} · <bdi>{view.nameOf(game.admin)}</bdi>
          </span>
        )}
        {lobby ? (
          <span>{t("lobby")}</span>
        ) : (
          <>
            <span>
              {game.phase === "over"
                ? t("gameOver")
                : t("round", { i: game.history.length + (game.phase === "reveal" ? 0 : 1), total: rounds })}
            </span>
            <strong>{t("score", { points: view.points })}</strong>
          </>
        )}
        <select aria-label={t("language")} value={currentLanguage()} onChange={(e) => setLanguage(e.target.value)}>
          {languages.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="stage">
        {session.status !== "connected" ? (
          <h2 className="big" role="status">
            {t(session.connection.error ?? (session.connection.online ? "syncing" : "resuming"))}
          </h2>
        ) : board ? (
          <Line view={view} />
        ) : (
          <>
            {lobby && <Invite access={access} />}
            <Gallery view={view} />
          </>
        )}
      </div>
    </div>
  );
}
