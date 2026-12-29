import { useState } from "react";
import { formatNumber, t } from "../i18n";

/** A number stays covered until the player taps it. */
export function PrivateNumber({ value }: { value: number }) {
  const [visible, setVisible] = useState(false);
  return (
    <button
      type="button"
      className="privateNumber"
      aria-label={visible ? t("hideNumber") + " " + formatNumber(value) : t("showNumber")}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={() => setVisible(!visible)}
    >
      {visible ? formatNumber(value) : "•••"}
    </button>
  );
}
