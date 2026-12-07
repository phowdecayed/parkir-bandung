"use client";

import {
  useId,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

const DRAG_SLOP = 8;
const COLLAPSE_DISTANCE = 56;

interface SheetDrag {
  pointerId: number;
  startX: number;
  startY: number;
  maxOffset: number;
}

export function MobileParkingSheet({
  expanded,
  onExpandedChange,
  title,
  children,
}: {
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  const contentId = useId();
  const sheetRef = useRef<HTMLElement>(null);
  const dragRef = useRef<SheetDrag | null>(null);
  const suppressClick = useRef(false);
  const [dragOffset, setDragOffset] = useState<number | null>(null);

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    const sheet = sheetRef.current;
    if (!expanded || !sheet) return;

    const maxOffset =
      sheet.getBoundingClientRect().height -
      event.currentTarget.getBoundingClientRect().height;
    if (maxOffset < DRAG_SLOP) return;

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      maxOffset,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const dx = Math.abs(event.clientX - drag.startX);
    const dy = event.clientY - drag.startY;
    if (Math.max(dx, Math.abs(dy)) < DRAG_SLOP && !suppressClick.current) return;

    suppressClick.current = true;
    setDragOffset(dy > dx ? Math.min(dy, drag.maxOffset) : 0);
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    dragRef.current = null;
    setDragOffset(null);
    const dx = Math.abs(event.clientX - drag.startX);
    const dy = event.clientY - drag.startY;
    suppressClick.current ||= Math.max(dx, Math.abs(dy)) >= DRAG_SLOP;
    if (dy > dx && dy >= Math.min(COLLAPSE_DISTANCE, drag.maxOffset)) {
      onExpandedChange(false);
    }
  }

  function cancelDrag(event: PointerEvent<HTMLButtonElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragOffset(null);
  }

  return (
    <section
      ref={sheetRef}
      style={
        dragOffset === null ? undefined : { transform: `translateY(${dragOffset}px)` }
      }
      className={`absolute bottom-0 left-0 right-0 z-20 flex flex-col rounded-t-2xl border-t bg-background/98 shadow-2xl backdrop-blur-md md:hidden ${
        expanded ? "max-h-[55dvh]" : "max-h-16"
      } ${
        expanded && dragOffset === null
          ? "motion-safe:transition-transform motion-safe:duration-150"
          : ""
      }`}
    >
      <button
        type="button"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={cancelDrag}
        onClick={(event) => {
          if (event.detail === 0 || !suppressClick.current) {
            onExpandedChange(!expanded);
          }
        }}
        aria-expanded={expanded}
        aria-controls={contentId}
        aria-label="Tampilkan atau sembunyikan daftar parkir"
        className={`flex w-full shrink-0 touch-none select-none flex-col items-center gap-1.5 rounded-t-2xl border-b px-4 pb-2.5 pt-2 text-left [-webkit-user-select:none] ${
          expanded ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
        }`}
      >
        <span
          aria-hidden="true"
          className="h-1 w-9 rounded-full bg-muted-foreground/30"
        />
        <span className="flex w-full items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold">{title}</span>
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            {expanded ? "Sembunyikan" : "Lihat daftar"}
            {expanded ? (
              <ChevronDown aria-hidden="true" className="size-4" />
            ) : (
              <ChevronUp aria-hidden="true" className="size-4" />
            )}
          </span>
        </span>
      </button>
      <div
        id={contentId}
        hidden={!expanded}
        className="min-h-0 flex-1 overflow-y-auto p-3.5"
      >
        {expanded && children}
      </div>
    </section>
  );
}
