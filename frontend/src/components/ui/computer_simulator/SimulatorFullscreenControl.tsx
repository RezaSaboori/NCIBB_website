import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";

import { useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";

type Drag = {
  pointer: number;
  startX: number;
  startPosition: number;
  moved: boolean;
};

const clamp = (position: number) => Math.min(1, Math.max(0, position));
const enterIcon = "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6";
const exitIcon = "M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6";

export function SimulatorFullscreenControl({
  expanded,
  onToggle,
}: {
  expanded: boolean;
  onToggle: () => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const control = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag>();
  const cancelClick = useRef(false);
  const [position, setPosition] = useState(1);
  const label = expanded ? "خروج از تمام‌صفحه" : "نمایش تمام‌صفحه";

  useLayoutEffect(() => {
    if (expanded) control.current?.focus({ preventScroll: true });
  }, [expanded]);

  function pointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    cancelClick.current = false;
    drag.current = {
      pointer: event.pointerId,
      startX: event.clientX,
      startPosition: position,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    const width = track.current?.clientWidth;

    if (!active || active.pointer !== event.pointerId || !width) return;

    const delta = event.clientX - active.startX;

    if (!active.moved && Math.abs(delta) < 5) return;
    if (!active.moved) {
      active.moved = true;
      cancelClick.current = true;
    }
    setPosition(clamp(active.startPosition + delta / width));
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    if (event.type === "pointerup") {
      const bounds = event.currentTarget.getBoundingClientRect();

      cancelClick.current ||=
        event.clientY < bounds.top || event.clientY > bounds.bottom;
    }
    drag.current = undefined;
  }

  function activate(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail && cancelClick.current) {
      cancelClick.current = false;

      return;
    }
    onToggle();
  }

  function moveWithKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (expanded && event.key === "Escape") {
      event.preventDefault();
      onToggle();

      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setPosition((previous) =>
      clamp(previous + (event.key === "ArrowLeft" ? -0.1 : 0.1)),
    );
  }

  return (
    <div ref={track} className="computer-simulator__control-track">
      <button
        ref={control}
        aria-keyshortcuts="ArrowLeft ArrowRight"
        aria-label={label}
        aria-pressed={expanded}
        className="glass-transparent computer-simulator__fullscreen"
        style={{ left: `${position * 100}%` }}
        title={label}
        type="button"
        onClick={activate}
        onKeyDown={moveWithKeyboard}
        onLostPointerCapture={finishDrag}
        onPointerCancel={finishDrag}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={finishDrag}
      >
        <Icon
          aria-hidden
          icon={{
            width: 24,
            height: 24,
            body: `<path d="${expanded ? exitIcon : enterIcon}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
          }}
        />
      </button>
    </div>
  );
}
