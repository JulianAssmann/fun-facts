import { StrictMode } from "react";
import type { ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { isLook } from "../creature/look";
import { currentLanguage, setLanguage } from "../i18n";
import type { Session } from "../session";
import { deviceStorage, recordFrom } from "../storage";
import { App } from "../ui/App";
import "../styles/index.css";

export const SESSION_KEY = "funfacts-session";
const SETTINGS_KEY = "funfacts-settings";

/** Name, creature and language, remembered on this device. */
export function loadSettings(session: Session) {
  const { name, look, language } = recordFrom(deviceStorage.get(SETTINGS_KEY));
  setLanguage(language);
  if (typeof name === "string") session.name = name;
  if (isLook(look)) session.look = look;
}

export const saveSettings = ({ name, look }: Session) =>
  deviceStorage.set(SETTINGS_KEY, { name, look, language: currentLanguage() });

export function show(props: ComponentProps<typeof App>) {
  createRoot(document.getElementById("app")!).render(
    <StrictMode>
      <App {...props} />
    </StrictMode>,
  );
}
