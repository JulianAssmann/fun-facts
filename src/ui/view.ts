import { turnOf } from "../game/state";
import type { Phase, PlayerId } from "../game/state";
import { maxPoints } from "../game/scoring";
import { t } from "../i18n";
import type { Session } from "../session";

export type View = ReturnType<typeof describe>;

/** What the components need to know, worked out once per update. */
export function describe(session: Session) {
  const { game, people, players, me } = session;
  const here = (id: PlayerId) => people.find((p) => p.id === id);
  const nameOf = (id: PlayerId) => here(id)?.name || game.entries[id]?.name || t("guest");

  const askerId = session.asker;
  const asker = players.find((p) => p.id === askerId);
  const turnId = turnOf(game);
  const turnPlayer = players.find((p) => p.id === turnId);
  const synced = session.isSynced;
  const reveal = session.reveal;
  const current = game.history.length - 1;
  /** Per round: how many names have scored, how many are out of place, and how many there are. */
  const results = game.history.map(([scored, size], round) =>
    reveal && round === current
      ? { scored: reveal.counted.size, missed: reveal.outliers.size, size }
      : { scored, missed: size - scored, size },
  );

  return {
    session,
    game,
    /** The game's phase, or "waiting" for someone who came after the start. */
    phase: (session.isPlaying ? game.phase : "waiting") as Phase | "waiting",
    rounds: session.rounds,
    nameOf,

    adminName: here(game.admin)?.name || game.entries[game.admin]?.name || t("admin"),
    adminGone: synced && !here(game.admin),

    askerId,
    askerName: nameOf(askerId),
    iAsk: askerId === me,
    askerGone: synced && askerId !== me && (!asker || asker.away),
    nextAskerId: session.playerAfter(askerId),

    turnId,
    turnName: turnId ? nameOf(turnId) : "",
    myTurn: session.isMyTurn,
    turnGone: synced && turnId !== null && turnId !== me && (!turnPlayer || turnPlayer.away),

    answeredCount: players.filter((p) => p.answered).length,
    /** Names of those who still have to answer. */
    missing: players.filter((p) => !p.answered && !p.away).map((p) => p.name || t("guest")),
    activeCount: players.filter((p) => !p.away).length,

    reveal,
    results,
    /** Goes up one by one during the reveal. */
    points: results.reduce((sum, { scored }) => sum + scored, 0),
    maxPoints: maxPoints(game.history),
  };
}
