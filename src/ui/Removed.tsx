import { t } from "../i18n";
import type { RoomAccess } from "../net/access";

/** What someone sees after the admin has removed them. */
export const Removed = ({ access }: { access: RoomAccess | undefined }) => (
  <main>
    <section id="card">
      <p id="q" className="big">
        {t("removedTitle")}
      </p>
      <p>{t("removedText")}</p>
    </section>
    <div id="acts">
      {access && (
        <button className="big" type="button" onClick={() => access.openNewRoom()}>
          {t("newRoom")}
        </button>
      )}
    </div>
  </main>
);
