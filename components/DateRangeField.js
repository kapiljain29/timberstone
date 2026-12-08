"use client";

// One field for a From – To date range (react-day-picker): a box showing
// the range ("1 Dec 2026 – 8 Dec 2026", or `placeholder`) that opens a
// two-month calendar with quick presets (Today, Last 7 days, …) and Clear.
// Values are calendar days "YYYY-MM-DD" ("" = open end) — the list APIs'
// `from_date` / `to_date`. onChange(from, to) fires once a range is picked
// (a single day = from and to the same), on a preset and on Clear.

import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { dateToDay, dayToDate, formatDay } from "@/lib/format";

function presets() {
  const today = new Date();
  const daysAgo = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);
  const monthStart = (offset) => new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const monthEnd = (offset) => new Date(today.getFullYear(), today.getMonth() + offset + 1, 0);
  return [
    ["Today", today, today],
    ["Yesterday", daysAgo(1), daysAgo(1)],
    ["Last 7 Days", daysAgo(6), today],
    ["Last 30 Days", daysAgo(29), today],
    ["This Month", monthStart(0), today],
    ["Last Month", monthStart(-1), monthEnd(-1)],
  ];
}

export default function DateRangeField({ id, label, from, to, onChange, placeholder = "Any date" }) {
  const [open, setOpen] = useState(false);
  // The range being picked in the calendar; applied once both ends are set.
  const [draft, setDraft] = useState(undefined);
  // Where the calendar opens, decided from the space on screen when opened.
  const [layout, setLayout] = useState({ months: 2, alignRight: false });
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (!open) {
      setDraft(from ? { from: dayToDate(from), to: to ? dayToDate(to) : undefined } : undefined);
      const months = window.innerWidth >= 760 ? 2 : 1;
      const left = wrapRef.current.getBoundingClientRect().left;
      setLayout({ months, alignRight: left + (months === 2 ? 700 : 420) > window.innerWidth });
    }
    setOpen(!open);
  }

  function apply(start, end) {
    onChange(start ? dateToDay(start) : "", end ? dateToDay(end) : "");
    setOpen(false);
  }

  // Two clicks make a range: the first starts it, the second (any day,
  // earlier or the same) ends it and applies it. react-day-picker's own
  // range value is ignored — it ends the range on the first click.
  function select(_range, day) {
    if (!draft?.from || draft.to) {
      setDraft({ from: day, to: undefined });
      return;
    }
    const [start, end] = day < draft.from ? [day, draft.from] : [draft.from, day];
    setDraft({ from: start, to: end });
    apply(start, end);
  }

  const text = from || to ? `${from ? formatDay(from) : "Any"} – ${to ? formatDay(to) : "Any"}` : placeholder;

  return (
    <div className="wf-field">
      <label htmlFor={id}>{label}</label>
      <div className="wf-daterange" ref={wrapRef}>
        <button
          id={id}
          type="button"
          className={`wf-input wf-daterange-button${from || to ? "" : " empty"}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={toggle}
        >
          <span>{text}</span>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <rect x="3.5" y="5" width="17" height="15.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M3.5 9.5h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
        {open && (
          <div className={`wf-daterange-pop${layout.alignRight ? " right" : ""}`} role="dialog" aria-label={label}>
            <div className="wf-daterange-presets">
              {presets().map(([name, start, end]) => (
                <button key={name} type="button" onClick={() => apply(start, end)}>
                  {name}
                </button>
              ))}
              <button type="button" className="clear" onClick={() => apply(null, null)} disabled={!from && !to}>
                Clear
              </button>
            </div>
            <div>
              <DayPicker
                mode="range"
                numberOfMonths={layout.months}
                // Opens on the picked range, else ending on this month.
                defaultMonth={draft?.from || new Date(new Date().getFullYear(), new Date().getMonth() - (layout.months - 1), 1)}
                selected={draft}
                onSelect={select}
                weekStartsOn={1}
              />
              <p className="wf-daterange-hint">{draft?.from && !draft?.to ? "Now pick the end date (or the same day)." : "Pick the start date."}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
