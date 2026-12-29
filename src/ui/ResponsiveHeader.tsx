import { useState } from "react";
import type { ReactNode } from "react";
import { t } from "../i18n";

export function ResponsiveHeader({ compact, children }: { compact: boolean; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <header className={compact ? "compact" : ""}>
      {compact && (
        <button className="chip" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {t("settings")}
        </button>
      )}
      {children}
    </header>
  );
}
