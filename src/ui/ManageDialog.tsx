import { useEffect, useRef, useState } from "react";
import { Creature } from "../creature/Creature";
import type { PlayerId } from "../game/state";
import { t } from "../i18n";
import type { Session } from "../session";
import { Dialog } from "./Dialog";

interface Props {
  session: Session;
  open: boolean;
  onClose: () => void;
}

/** For the admin: put someone else in charge, or remove a player after confirming it. */
export function ManageDialog({ session, open, onClose }: Props) {
  const [removing, setRemoving] = useState<PlayerId | null>(null);
  const others = session.people.filter((person) => !person.isMe);
  const target = others.find(({ id }) => id === removing);

  useEffect(() => {
    if (!open) setRemoving(null);
  }, [open]);

  // So that Enter doesn't remove anyone by accident.
  const spare = useRef<HTMLButtonElement>(null);
  useEffect(() => spare.current?.focus(), [target?.id]);

  if (target) {
    const name = target.name || t("guest");
    const remove = () => {
      session.ban(target.id);
      onClose();
    };
    return (
      <Dialog id="manager" open={open} onClose={onClose}>
        <h2 id="manager-title" className="big">
          {t("removeTitle", { name })}
        </h2>
        <p>{t("removeText", { name })}</p>
        <div className="buttons end">
          <button id="spare" ref={spare} className="outline" type="button" onClick={() => setRemoving(null)}>
            {t("cancel")}
          </button>
          <button id="remove" className="big primary danger" type="button" onClick={remove}>
            {t("remove")}
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog id="manager" open={open} onClose={onClose}>
      <h2 id="manager-title" className="big">
        {t("manageTitle")}
      </h2>
      <ul id="people">
        {others.map(({ id, name, look, away }) => (
          <li key={id}>
            <Creature look={look} asleep={away} />
            <strong>
              {name || t("guest")}
              {away && <small>{t("away")}</small>}
            </strong>
            <div>
              {session.players.some((player) => player.id === id) && (
                <button
                  type="button"
                  onClick={() => {
                    session.makeAdmin(id);
                    onClose();
                  }}
                >
                  {t("makeAdmin")}
                </button>
              )}
              <button type="button" className="danger" onClick={() => setRemoving(id)}>
                {t("remove")}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="stack">
        <button className="link" type="button" onClick={onClose}>
          {t("close")}
        </button>
      </div>
    </Dialog>
  );
}
