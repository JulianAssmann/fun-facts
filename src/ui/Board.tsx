import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { PrivateNumber } from "./PrivateNumber";
import "./mobile.css";
import { Creature } from "../creature/Creature";
import { colourOf, isPale } from "../creature/look";
import { restOfLine } from "../game/state";
import type { PlayerId } from "../game/state";
import { formatNumber, t } from "../i18n";
import type { Session } from "../session";
import type { View } from "./view";

/** CSS order of a name that isn't in the line yet: below everything. */
export const TRAY = 950;
/** Pixels from the edge where dragging starts to scroll. */
const EDGE = 40;
const DRAG_LIFT = "scale(.83) rotate(-2deg)";
const calm = matchMedia("(prefers-reduced-motion: reduce)");

export function Board({ view }: { view: View }) {
  const { session, game, myTurn, reveal } = view;
  const others = restOfLine(game);
  const shown = reveal?.shown.size;
  const active = shown ? game.line[game.line.length - shown] : myTurn ? session.me : undefined;
  const items = lineUp(view, others).map((tag) => ({
    ...tag,
    name: game.entries[tag.id]?.name ?? "",
    look: game.entries[tag.id]?.look ?? 0,
    revealed: reveal?.shown.has(tag.id) ?? false,
  }));
  return (
    <>
      <div className="turnQueue">
        {game.phase === "place" &&
          game.order.slice(game.turn).map((id) => (
            <span key={id} title={game.entries[id]?.name}>
              <Creature look={game.entries[id]?.look ?? 0} />
            </span>
          ))}
      </div>

      <PlacementBoard
        items={items}
        others={others}
        me={session.me}
        preview={session.preview}
        move={myTurn ? (index) => session.movePreview(index) : undefined}
        active={active}
        revision={game.version}
        size={game.order.length}
      />
    </>
  );
}

interface BoardProps {
  items: (Tag & { name: string; look: number; revealed: boolean })[];
  others: string[];
  me: string;
  preview: number | null;
  move?: (index: number) => void;
  active?: string;
  revision: number;
  size: number;
  practice?: boolean;
  /** A fictional peer's drag preview in the tutorial only; never grants control. */
  scriptedDrag?: PlayerId;
}

/** Keep the same DOM nodes throughout a gesture so touch and keyboard focus follow the moving name. */
export function PlacementBoard({
  items,
  others,
  me,
  preview,
  move,
  active,
  revision,
  size,
  practice = false,
  scriptedDrag,
}: BoardProps) {
  const board = useRef<HTMLDivElement>(null);
  const tags = useRef(new Map<PlayerId, HTMLElement>());
  const positions = useRef(new Map<PlayerId, number>()); // offsetTop after the last update
  const drag = useRef<{ pointer: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const target = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!active || drag.current || practice) return;
    tags.current.get(active)?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [active, preview, revision, practice]);
  const stopDragging = () => {
    drag.current = null;
    setDragging(false);
  };

  /** Keeps the dragged name under the pointer. */
  const follow = () => {
    const tag = tags.current.get(me);
    if (!tag || !board.current) return;
    if (!drag.current) {
      tag.style.transform = "";
      return;
    }
    if (target.current) {
      target.current.style.top = tag.offsetTop + "px";
      target.current.style.height = tag.offsetHeight + "px";
    }
    const offset = drag.current.y - board.current.getBoundingClientRect().top - tag.offsetTop - tag.offsetHeight / 2;
    tag.style.transform = `translateY(${offset}px) ${DRAG_LIFT}`;
  };

  /** The position in the line at this height, or null while the name is still below it. */
  const indexAt = (clientY: number) => {
    const y = clientY - board.current!.getBoundingClientRect().top;
    const line = others.flatMap((id) => tags.current.get(id) ?? []);
    const last = line.at(-1);
    if (preview === null && last && y > last.offsetTop + last.offsetHeight + 28) return null;
    return line.filter((tag) => tag.offsetTop + tag.offsetHeight / 2 < y).length;
  };

  useEffect(stopDragging, [revision]);

  // Names slide to their new place.
  useLayoutEffect(() => {
    for (const [id, tag] of tags.current) {
      const before = positions.current.get(id);
      const isDragged = drag.current !== null && id === me;
      if (before !== undefined && before !== tag.offsetTop && !isDragged && !calm.matches) {
        const scripted = id === scriptedDrag;
        const from = { transform: `translateY(${before - tag.offsetTop}px)${scripted ? " " + DRAG_LIFT : ""}` };
        tag.animate([from, { transform: scripted ? DRAG_LIFT : "none" }], {
          duration: scripted ? 300 : 170,
          easing: "ease-out",
        });
      }
    }
    positions.current = new Map([...tags.current].map(([id, tag]) => [id, tag.offsetTop]));
    follow();
    // The same gap indicator follows the fictional peer's preview, without pointer events.
    const scripted = scriptedDrag && tags.current.get(scriptedDrag);
    if (scripted && target.current) {
      target.current.style.top = scripted.offsetTop + "px";
      target.current.style.height = scripted.offsetHeight + "px";
    }
  });

  // The pointer can leave the name while dragging, so the whole window listens.
  useEffect(() => {
    if (!dragging) return;
    const track = (event: PointerEvent) => {
      if (event.pointerId !== drag.current?.pointer) return;
      drag.current.y = event.clientY;
      scrollNearEdge(event.clientY, board.current);
      const index = indexAt(event.clientY);
      if (index !== null) move?.(index);
      follow();
    };
    const end = (event: PointerEvent) => {
      if (event.pointerId === drag.current?.pointer) stopDragging();
    };
    addEventListener("pointermove", track);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
    return () => {
      removeEventListener("pointermove", track);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
    };
  });

  const grab = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button > 0 || !event.isPrimary || !others.length) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
    drag.current = { pointer: event.pointerId, y: event.clientY };
    setDragging(true);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    move?.(Math.max(0, Math.min(others.length, preview === null ? others.length : preview + step)));
  };

  function tap(event: MouseEvent<HTMLDivElement>) {
    if (!move || !others.length || (event.target as Element).closest(".mine,button")) return;
    const at = indexAt(event.clientY);
    if (at !== null) move(at);
  }
  return (
    <div
      id={practice ? "practiceBoard" : "board"}
      className="lineBoard"
      onClick={move ? tap : undefined}
      data-density={size > 8 ? "small" : size > 5 ? "medium" : "large"}
      ref={board}
    >
      {((dragging && preview !== null) || scriptedDrag) && (
        <div ref={target} className="dropTarget" aria-hidden="true" />
      )}
      <span className="srOnly" aria-live="polite">
        {[...items]
          .sort((a, b) => a.order - b.order)
          .map(({ name, answer, order, revealed }, i) =>
            order === TRAY ? "" : i + 1 + ". " + name + (answer !== null && revealed ? " " + formatNumber(answer) : ""),
          )
          .join(", ")}
      </span>
      <p>{t("most")}</p>
      <p className="least">{t("least")}</p>
      {items.map(({ id, order, kind, answer, name, look, revealed }) => {
        const isMe = id === me;
        const style: CSSProperties = { order, background: colourOf(look), color: isPale(look) ? "#23150d" : "#fff" };
        const handles = isMe && move && { tabIndex: 0, "aria-label": t("dragLabel"), onPointerDown: grab, onKeyDown };
        return (
          <div
            key={id}
            ref={(tag) => {
              if (tag) tags.current.set(id, tag);
              return () => {
                tags.current.delete(id);
              };
            }}
            aria-hidden={!isMe || !move || undefined}
            className={`tag ${kind} ${id === scriptedDrag ? "drag scriptedDrag" : isMe && dragging ? "drag" : ""}`}
            style={style}
            {...handles}
          >
            <Creature
              look={look}
              outlined
              reaction={kind === "right" ? "happy" : kind === "wrong" ? "sad" : undefined}
            />
            <span className="name">
              {name || t("guest")}
              {isMe && !practice && ` ${t("youTag")}`}
            </span>
            {/* The key makes the number flip over when it is revealed. */}
            <b key={revealed ? "shown" : "secret"} className={revealed ? "flip" : ""}>
              {answer === null ? "?" : isMe && !revealed ? <PrivateNumber value={answer} /> : formatNumber(answer)}
            </b>
            {kind === "right" && (
              <em className="plus" aria-hidden="true">
                +1
              </em>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface Tag {
  id: PlayerId;
  order: number;
  kind: string;
  /** The number to show, or null while it is secret. */
  answer: number | null;
}

/** All names to draw, sorted by id so that the DOM order never changes. */
function lineUp(view: View, others: PlayerId[]): Tag[] {
  const { session, turnId, myTurn } = view;
  const names = others.map((id, i) => ({
    id,
    order: 2 * i + 2,
    kind: kindOf(view, id),
    answer: visibleAnswer(view, id),
  }));

  if (turnId) {
    const position = myTurn ? session.preview : previewOf(session, turnId, others.length);
    const inTray = position === null;
    if (myTurn || !inTray) {
      names.push({
        id: turnId,
        order: inTray ? TRAY : 2 * position + 1,
        kind: (myTurn ? "mine" : "ghost") + (inTray ? " tray" : ""),
        answer: visibleAnswer(view, turnId),
      });
    }
  }
  return names.sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** How a name looks during the reveal. */
function kindOf({ reveal }: View, id: PlayerId) {
  if (reveal?.outliers.has(id)) return "wrong";
  if (reveal?.counted.has(id)) return "right";
  return "";
}

/** Until the reveal, players only see their own. */
function visibleAnswer({ session, game, reveal }: View, id: PlayerId): number | null {
  if (reveal?.shown.has(id)) return game.entries[id]?.answer ?? null;
  if (id === session.me && session.isMyTurn && session.answer && session.hasAnswered) return session.answer.value;
  return null;
}

/** Where another player is holding their name, if known. */
function previewOf(session: Session, id: PlayerId, max: number): number | null {
  const { game } = session;
  const preview = session.players.find((p) => p.id === id)?.preview;
  if (preview?.version === game.version && Number.isInteger(preview.index)) {
    if (preview.index >= 0 && preview.index <= max) return preview.index;
  }
  return game.phase === "adjust" ? game.line.indexOf(id) : null;
}

/** From below the line, the first step leads to the lowest place. */
export function movePreviewBy(session: Session, step: number) {
  const lowest = restOfLine(session.game).length;
  session.movePreview(session.preview === null ? lowest : session.preview + step);
}

function scrollNearEdge(y: number, board: HTMLElement | null) {
  const area = board?.closest("dialog, main");
  if (!area) return;
  const { top, bottom } = area.getBoundingClientRect();
  const step = y < Math.max(0, top) + EDGE ? -10 : y > Math.min(innerHeight, bottom) - EDGE ? 10 : 0;
  if (!step) return;
  area.scrollBy(0, step);
  if (area.tagName !== "DIALOG") scrollBy(0, step); // on very low screens the whole page scrolls
}
