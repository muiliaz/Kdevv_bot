import { useRef, useState, type ReactNode, type TouchEvent } from "react";
import { monthLabel, shiftMonth } from "../pages/client/dateUtils";
import Icon from "./Icon";

interface Props {
  month: string;
  onMonthChange: (month: string) => void;
  renderMonth: (month: string) => ReactNode;
  /** Disables the "previous month" control/swipe past this point (e.g. can't book in the past). */
  canGoPrev?: (month: string) => boolean;
}

const SWIPE_THRESHOLD_RATIO = 0.22;
const TRANSITION_MS = 280;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

// The track is 300% wide (three pages side by side), so percentages in its own
// transform are relative to that 300%, not to the container — centering on the
// middle page means shifting left by one third of the track, i.e. -33.3333%,
// not -100% (which would fly the whole track three container-widths off-screen).
const POS_PREV = "0%";
const POS_CENTER = "-33.3333%";
const POS_NEXT = "-66.6667%";

/**
 * A real drag-following month carousel: the grid tracks the finger 1:1 during
 * the gesture (no lag, no "wait for touchend"), then either completes the
 * page turn or springs back — the same physics whether triggered by a swipe
 * or by tapping the chevrons, so both feel identical.
 */
export default function MonthSwiper({ month, onMonthChange, renderMonth, canGoPrev }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startY: number; active: boolean } | null>(null);
  const [locked, setLocked] = useState(false);

  const prevMonth = shiftMonth(month, -1);
  const nextMonth = shiftMonth(month, 1);
  const prevDisabled = canGoPrev ? !canGoPrev(month) : false;

  function setTrack(transform: string, withTransition: boolean) {
    const el = trackRef.current;
    if (!el) return;
    el.style.transition = withTransition ? `transform ${TRANSITION_MS}ms ${EASE}` : "none";
    el.style.transform = transform;
  }

  function settle(target: "prev" | "next" | "center") {
    setLocked(true);
    if (target === "center") {
      setTrack(`translate3d(${POS_CENTER}, 0, 0)`, true);
      window.setTimeout(() => setLocked(false), TRANSITION_MS);
      return;
    }
    setTrack(`translate3d(${target === "next" ? POS_NEXT : POS_PREV}, 0, 0)`, true);
    window.setTimeout(() => {
      onMonthChange(target === "next" ? nextMonth : prevMonth);
      setTrack(`translate3d(${POS_CENTER}, 0, 0)`, false);
      setLocked(false);
    }, TRANSITION_MS);
  }

  function onTouchStart(e: TouchEvent) {
    if (locked) return;
    drag.current = { startX: e.touches[0].clientX, startY: e.touches[0].clientY, active: false };
  }

  function onTouchMove(e: TouchEvent) {
    const state = drag.current;
    if (!state || locked) return;
    const dx = e.touches[0].clientX - state.startX;
    const dy = e.touches[0].clientY - state.startY;

    if (!state.active) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.current = null; // vertical scroll intent — let the page scroll instead
        return;
      }
      state.active = true;
    }

    if (prevDisabled && dx > 0) {
      // Resist dragging into a disabled "previous" page instead of dead-stopping.
      setTrack(`translate3d(calc(${POS_CENTER} + ${dx / 3}px), 0, 0)`, false);
      return;
    }
    setTrack(`translate3d(calc(${POS_CENTER} + ${dx}px), 0, 0)`, false);
  }

  function onTouchEnd(e: TouchEvent) {
    const state = drag.current;
    drag.current = null;
    if (!state || !state.active || locked) return;

    const dx = e.changedTouches[0].clientX - state.startX;
    const width = containerRef.current?.offsetWidth ?? 1;

    if (dx < 0 && Math.abs(dx) > width * SWIPE_THRESHOLD_RATIO) {
      settle("next");
    } else if (dx > 0 && dx > width * SWIPE_THRESHOLD_RATIO && !prevDisabled) {
      settle("prev");
    } else {
      settle("center");
    }
  }

  function tapNav(direction: "prev" | "next") {
    if (locked) return;
    if (direction === "prev" && prevDisabled) return;
    settle(direction);
  }

  return (
    <div>
      <div className="calendar-header">
        <button className="calendar-nav-btn" onClick={() => tapNav("prev")} disabled={prevDisabled} aria-label="Предыдущий месяц">
          <Icon name="chevron-left" size={18} />
        </button>
        <div className="calendar-month-label">{monthLabel(month)}</div>
        <button className="calendar-nav-btn" onClick={() => tapNav("next")} aria-label="Следующий месяц">
          <Icon name="chevron-right" size={18} />
        </button>
      </div>

      <div
        className="month-swiper"
        ref={containerRef}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div className="month-swiper-track" ref={trackRef} style={{ transform: `translate3d(${POS_CENTER}, 0, 0)` }}>
          <div className="month-swiper-page">{renderMonth(prevMonth)}</div>
          <div className="month-swiper-page">{renderMonth(month)}</div>
          <div className="month-swiper-page">{renderMonth(nextMonth)}</div>
        </div>
      </div>
    </div>
  );
}
