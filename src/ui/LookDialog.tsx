import { Creature } from "../creature/Creature";
import { PARTS, changePart, randomLook, unpack } from "../creature/look";
import { t } from "../i18n";
import type { Session } from "../session";
import { Dialog } from "./Dialog";
import { setCreatureMotion, useCreatureMotion } from "../creature/motion";

interface Props {
  session: Session;
  open: boolean;
  onClose: () => void;
}

/** Lets players design their creature. */
export const LookDialog = ({ session, open, onClose }: Props) => (
  <Dialog id="looks" open={open} onClose={onClose}>
    <h2 id="looks-title" className="big">
      {t("lookTitle")}
    </h2>
    <Creature look={session.look} />
    <div id="parts">
      {PARTS.map(({ label, count }, part) => {
        const name = t(label);
        const change = (step: number) => session.setLook(changePart(session.look, part, step));
        return (
          <div key={label}>
            <button type="button" aria-label={t("lookPrev", { part: name })} onClick={() => change(-1)}>
              ‹
            </button>
            <strong>
              {name}
              <small className="partPosition">
                {unpack(session.look)[part]! + 1} / {count}
              </small>
            </strong>
            <button type="button" aria-label={t("lookNext", { part: name })} onClick={() => change(1)}>
              ›
            </button>
          </div>
        );
      })}
    </div>
    <CreatureMotionOption />
    <div className="buttons">
      <button id="random" className="outline" type="button" onClick={() => session.setLook(randomLook())}>
        {t("lookRandom")}
      </button>
      <button id="done" className="big primary" type="button" onClick={onClose}>
        {t("lookDone")}
      </button>
    </div>
  </Dialog>
);

function CreatureMotionOption() {
  const enabled = useCreatureMotion();
  return (
    <label className="creatureMotionOption">
      <span>
        <strong>{t("lookMotion")}</strong>
        <small>{t("lookMotionHint")}</small>
      </span>
      <input type="checkbox" checked={enabled} onChange={(event) => setCreatureMotion(event.target.checked)} />
    </label>
  );
}
