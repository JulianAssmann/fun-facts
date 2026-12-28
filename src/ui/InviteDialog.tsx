import { useEffect, useState } from "react";
import { t } from "../i18n";
import type { RoomAccess } from "../net/access";
import type { Session } from "../session";
import { Dialog } from "./Dialog";

interface Props {
  session: Session;
  access: RoomAccess;
  open: boolean;
  onClose: () => void;
  onProtect: () => void;
}

/** The link to send, and the way to protect the room while nobody else is in it. */
export function InviteDialog({ session, access, open, onClose, onProtect }: Props) {
  const [result, setResult] = useState<"inviteCopied" | "inviteManual" | null>(null);
  const alone = session.connection.online && session.people.length === 1;

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), 2500);
    return () => clearTimeout(timer);
  }, [result]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(access.link);
      setResult("inviteCopied");
    } catch {
      setResult("inviteManual");
    }
  };

  return (
    <Dialog id="share" open={open} onClose={onClose}>
      <h2 id="share-title" className="big">
        {t("inviteTitle")}
      </h2>
      <p id="sharel">{t(access.isOwn ? "inviteTextLocked" : "inviteText")}</p>
      <div className="stack">
        <button id="copy" className="big primary" type="button" onClick={copy}>
          {t(result ?? "invite")}
        </button>
        {alone && !access.isLocked && (
          <button id="pw" className="outline" type="button" onClick={onProtect}>
            {t("passwordSet")}
          </button>
        )}
        <button id="close" className="link" type="button" onClick={onClose}>
          {t("close")}
        </button>
      </div>
    </Dialog>
  );
}
