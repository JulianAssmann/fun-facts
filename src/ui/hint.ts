import { MAX_PLAYERS } from "../game/state";
import { rating } from "../game/scoring";
import { formatList, t } from "../i18n";
import type { View } from "./view";

/** The sentence below the card that says what is going on and what to do. */
export function hint(view: View): string {
  const { session, phase, game } = view;

  switch (phase) {
    case "waiting":
      return t(session.players.length ? "lateText" : "lateEmpty");
    case "lobby": {
      if (!session.isAdmin) return t("lobbyWait", { name: view.adminName });
      const count = session.people.length;
      return t(count < 2 ? "lobbyAlone" : count > MAX_PLAYERS ? "lobbyFull" : "lobbyReady", { max: MAX_PLAYERS });
    }
    case "ask":
      if (view.iAsk) return t("hintWrite");
      if (view.askerGone) return t("hintAway", { name: view.askerName });
      return view.nextAskerId === session.me ? t("hintNextMe") : t("hintNext", { name: view.nameOf(view.nextAskerId) });
    case "answer":
      return answerHint(view);
    case "place": {
      if (game.mode === "parallel") return t("parallelHelp");
      const start = !game.line.length;
      if (view.myTurn) return t(start ? "turnFirst" : "turnMine");
      const text = t(start ? "turnFirstOther" : "turnOther", { name: view.turnName });
      return game.entries[session.me] ? text : `${text} ${t("joinNext")}`;
    }
    case "adjust":
      return view.myTurn ? t("lastMine") : t("lastOther", { name: view.turnName });
    case "reveal": {
      const [scored, size] = game.history.at(-1) ?? [0, 0];
      if (game.line.length < 2) return t("tooFew");
      if (game.moderated && view.reveal?.stage !== "done") return t("awaitReveal");
      if (view.reveal?.stage === "numbers") return t("revealing");
      if (view.reveal?.stage === "outliers") return t("outOfLine", { n: size - scored });
      if (view.reveal?.stage === "counting") return t("counting");
      return scored === size ? t("perfect", { n: scored }) : t("partly", { n: scored, all: size });
    }
    case "over": {
      const { key, percent } = rating(game.history);
      return t(key, { percent });
    }
  }
}

const MAX_NAMES = 3;

function answerHint({ session, answeredCount, missing }: View) {
  const all = session.game.players.length;
  if (!missing.length && answeredCount < 2) return t("needTwo");
  if (session.passed) return t("sitting");
  if (!session.hasAnswered) return t(answeredCount ? "hintAnswered" : "hintAnswer", { ready: answeredCount, all });
  if (all < 2) return t("lockedAlone");
  if (!missing.length) return t("allAnswered");
  if (missing.length > MAX_NAMES) return t("lockedWaitMany", { n: missing.length });
  return t("lockedWait", { names: formatList(missing) });
}
