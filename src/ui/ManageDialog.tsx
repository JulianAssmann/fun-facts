import { useEffect, useLayoutEffect, useRef, useState } from "react";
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

type Pending = { id: PlayerId; kind: "remove" | "promote" };

/** Confirm either sensitive action before changing the room. */
export function ManageDialog({ session, open, onClose }: Props) {
  const [pending, setPending] = useState<Pending | null>(null);
  const others = session.people.filter((person) => !person.isMe);
  const target = others.find(({ id }) => id === pending?.id);
  const promoting = pending?.kind === "promote";
  const canPromote = !!target && session.players.some((player) => player.id === target.id);

  useEffect(() => {
    if (!open || !target || (promoting && !canPromote)) setPending(null);
  }, [open, target, promoting, canPromote]);

  // So that Enter doesn't transfer control or remove anyone by accident.
  const spare = useRef<HTMLButtonElement>(null);
  const lastAction = useRef<Pending | null>(null);
  useLayoutEffect(() => {
    if (!open) {
      lastAction.current = null;
    } else if (pending && target) {
      lastAction.current = pending;
      spare.current?.focus();
    } else if (lastAction.current) {
      const { id, kind } = lastAction.current;
      document.getElementById(`manage-${kind}-${id}`)?.focus();
      lastAction.current = null;
    }
  }, [open, target?.id, pending]);

  if (target && pending) {
    const name = target.name || t("guest");
    const confirmAction = () => {
      if (!session.isAdmin) return;
      if (promoting) {
        if (!session.players.some((player) => player.id === target.id)) return;
        session.makeAdmin(target.id);
      } else {
        session.ban(target.id);
      }
      onClose();
    };
    return (
      <Dialog id="manager" open={open} onClose={onClose} descriptionId="manager-description">
        <h2 id="manager-title" className="big">
          {t(promoting ? "promoteTitle" : "removeTitle", { name })}
        </h2>
        <p id="manager-description">{t(promoting ? "promoteText" : "removeText", { name })}</p>
        <div className="buttons end">
          <button id="spare" ref={spare} className="outline" type="button" onClick={() => setPending(null)}>
            {t("cancel")}
          </button>
          <button
            id={promoting ? "promote" : "remove"}
            className={promoting ? "big primary" : "big primary danger"}
            type="button"
            disabled={promoting && !canPromote}
            onClick={confirmAction}
          >
            {t(promoting ? "confirmPromote" : "remove")}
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
                <button id={`manage-promote-${id}`} type="button" onClick={() => setPending({ id, kind: "promote" })}>
                  {t("makeAdmin")}
                </button>
              )}
              <button
                id={`manage-remove-${id}`}
                type="button"
                className="danger"
                onClick={() => setPending({ id, kind: "remove" })}
              >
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
