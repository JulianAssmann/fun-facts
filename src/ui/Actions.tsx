import type { ReactNode } from "react";
import { MAX_PLAYERS, restOfLine } from "../game/state";
import { formatList, t } from "../i18n";
import { movePreviewBy } from "./Board";
import type { View } from "./view";

interface ActionProps {
  id: string;
  onClick: () => void;
  disabled?: boolean;
  main?: boolean;
  children: ReactNode;
}

const Action = ({ main = false, ...props }: ActionProps) => (
  <button type="button" className={main ? "big" : "alt"} {...props} />
);

/** The buttons below the board. */
export function Actions({ view }: { view: View }) {
  const { session, phase, game } = view;
  const main = mainAction(view);
  const lowest = restOfLine(game).length;
  const running = phase !== "lobby" && phase !== "waiting";

  return (
    <div id="acts" className={phase === "lobby" ? "lobby" : undefined}>
      {view.myTurn && lowest > 0 && (
        <>
          {session.preview !== null && (
            <small role="status">{t("position", { i: session.preview + 1, n: lowest + 1 })}</small>
          )}
          <Action id="up" disabled={session.preview === 0} onClick={() => movePreviewBy(session, -1)}>
            {t("up")}
          </Action>
          <Action
            id="down"
            disabled={session.preview === null || session.preview === lowest}
            onClick={() => movePreviewBy(session, 1)}
          >
            {t("down")}
          </Action>
        </>
      )}
      {main && (
        <Action id="go" main disabled={main.disabled} onClick={main.run}>
          {main.label}
        </Action>
      )}
      {phase === "ask" && view.askerGone && (
        <Action id="skip" onClick={() => session.passQuestionOn()}>
          {t("skip", { name: view.askerName })}
        </Action>
      )}
      {running && view.turnGone && (
        <Action id="skip" onClick={() => session.skipTurn()}>
          {t("skip", { name: view.turnName })}
        </Action>
      )}
      {phase === "ask" && view.iAsk && view.nextAskerId !== session.me && (
        <Action id="hand" onClick={() => session.passQuestionOn()}>
          {t("handOver")}
        </Action>
      )}
      {phase !== "waiting" && view.adminGone && (
        <Action id="take" onClick={() => session.takeOverAsAdmin()}>
          {t("takeOver", { name: view.adminName })}
        </Action>
      )}
      {running && phase !== "over" && view.activeCount < 2 && (
        <Action
          id="leave"
          onClick={() => {
            if (confirm(t("confirmLobby"))) session.backToLobby();
          }}
        >
          {t("toLobby")}
        </Action>
      )}
      {phase === "answer" && (view.iAsk || view.askerGone) && (
        <Action id="swap" onClick={() => session.withdrawQuestion()}>
          {t("different")}
        </Action>
      )}
    </div>
  );
}

interface MainAction {
  label: string;
  run: () => void;
  disabled?: boolean;
}

/** The one step that moves the game on, if this player can take it. */
function mainAction(view: View): MainAction | null {
  const { session, phase, game } = view;
  switch (phase) {
    case "waiting":
      return view.activeCount ? null : { label: t("openLobby"), run: () => session.reopenLobby() };
    case "lobby":
      if (!session.isAdmin || session.people.length < 2) return null;
      return { label: t("startGame"), run: () => session.startGame() };
    case "ask":
      return null;
    case "answer":
      if (view.answeredCount < 2 || (!view.iAsk && !session.isAdmin)) return null;
      return {
        label: t(view.missing.length ? "startWithout" : "start"),
        run: () => {
          if (!view.missing.length || confirm(t("confirmExclude", { names: formatList(view.missing) })))
            session.startLineUp(view.missingIds);
        },
      };
    case "place":
    case "adjust": {
      if (!view.myTurn) return null;
      const stays = session.preview === game.line.indexOf(session.me);
      const adjusting = phase === "adjust";
      return {
        label: adjusting ? t(stays ? "stay" : "move") : t(game.line.length ? "place" : "placeFirst"),
        disabled: session.preview === null,
        run: () => session.placeName(),
      };
    }
    case "reveal":
      if (game.moderated && view.reveal?.stage !== "done" && (view.iAsk || session.isAdmin))
        return {
          label: t(game.step === game.line.length ? "showPoints" : "nextNumber"),
          run: () => session.revealNext(),
        };
      if (view.reveal?.stage !== "done" || (game.moderated && !view.iAsk && !session.isAdmin)) return null;
      return {
        label: t(game.history.length >= game.rounds ? "seeResult" : "nextRound"),
        run: () => session.nextRound(),
      };
    case "over":
      return session.isAdmin || view.activeCount < 2
        ? { label: t("changePack"), run: () => session.backToLobby() }
        : null;
  }
}

/** For the admin: people who arrived after the start. */
export function Latecomers({ view: { session, phase, game } }: { view: View }) {
  const calmMoment = phase === "ask" || phase === "answer" || phase === "reveal" || phase === "over";
  if (!session.isAdmin || !calmMoment) return null;
  const empty = game.players.filter((id) => session.gone(id) && !session.people.some((p) => p.id === id));
  const waiting = session.people.filter(({ id }) => !game.players.includes(id));
  if (!waiting.length) return null;
  return (
    <div id="late">
      {waiting.map(({ id, name }) => (
        <div key={id}>
          {game.players.length < MAX_PLAYERS && (
            <button type="button" onClick={() => session.letIn(id)}>
              {t("letIn", { name: name || t("guest") })}
            </button>
          )}
          {game.phase !== "over" &&
            empty.map((old) => {
              const label = t("replaceSeat", { name, old: game.seats[old] || t("guest") });
              return (
                <button
                  type="button"
                  key={old}
                  onClick={() => {
                    if (confirm(label + "?")) session.replace(id, old);
                  }}
                >
                  {label}
                </button>
              );
            })}
        </div>
      ))}
    </div>
  );
}
