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
  const nameOf = (id: PlayerId) => here(id)?.name || game.entries[id]?.name || game.seats[id] || t("guest");

  const askerId = session.asker;

  const turnId = turnOf(game);

  const missingIds = game.players.filter((id) => !players.some((p) => p.id === id && (p.answered || p.passed)));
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
    adminGone: session.gone(game.admin) && !here(game.admin),

    askerId,
    askerName: nameOf(askerId),
    iAsk: askerId === me,
    askerGone: askerId !== me && session.gone(askerId),
    nextAskerId: session.playerAfter(askerId),

    turnId,
    turnName: turnId ? nameOf(turnId) : "",
    myTurn: session.isMyTurn,
    turnGone: turnId !== null && turnId !== me && session.gone(turnId),

    answeredCount: players.filter((p) => p.answered).length,
    /** Names of those who still have to answer. */
    missingIds,
    missing: missingIds.map(nameOf),
    activeCount: game.players.filter((id) => !session.gone(id)).length,

    reveal,
    results,
    /** Goes up one by one during the reveal. */
    points: results.reduce((sum, { scored }) => sum + scored, 0),
    maxPoints: maxPoints(game.history),
  };
}
