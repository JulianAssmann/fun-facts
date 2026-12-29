import { useEffect, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { t } from "../i18n";
import { Dialog } from "./Dialog";

interface Props {
  open: boolean;
  onSubmit: (password: string) => Promise<void>;
  /** Without it, the password is required to go on. */
  onCancel?: () => void;
}

/** Sets a password for the room, or asks for it when joining. */
export function PasswordDialog({ open, onSubmit, onCancel }: Props) {
  const field = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(false);
  const joining = !onCancel;

  useEffect(() => {
    setVisible(false);
    setError(false);
    if (open) field.current?.focus();
  }, [open]);

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    const password = field.current?.value ?? "";
    if (!password.trim()) {
      field.current?.focus();
      return;
    }
    setBusy(true);
    try {
      await onSubmit(password);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog id="dlg" open={open} onClose={onCancel}>
      <form id="gate" onSubmit={submit}>
        <h2 id="dlg-title" className="big">
          {t(joining ? "passwordNeeded" : "passwordSet")}
        </h2>
        {!joining && <p id="gatel">{t("passwordChoose")}</p>}
        <input
          id="pass"
          type={visible ? "text" : "password"}
          ref={field}
          maxLength={80}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-labelledby="dlg-title"
        />
        <label>
          <input type="checkbox" checked={visible} onChange={() => setVisible(!visible)} />
          {t("showPw")}
        </label>
        {error && <p role="alert">{t("pwError")}</p>}
        <div className="buttons end">
          {!joining && (
            <button id="cancel" className="outline" type="button" onClick={onCancel}>
              {t("cancel")}
            </button>
          )}
          <button id="enter" className="big primary" disabled={busy}>
            {t(joining ? "passwordJoin" : "passwordProtect")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
