"use client";

// Supervisor app: a site's Daily Site Reports as a date-wise list — each
// day with its contractors and labour; tapping a day opens that report's
// details below it (DsrRows, compact: a card per contractor with badges,
// remark and photos), tapping again closes it. Used on the site screen
// and on the site's DSR page. reports = /api/mobile/sites/dsr/list items.

import { useState } from "react";
import { MIcon } from "@/components/MobileUI";
import DsrRows, { dsrTotals, plural } from "@/components/DsrRows";
import { formatDate, formatDateTime } from "@/lib/format";

export default function DsrDateList({ reports }) {
  // The day opened; null = none.
  const [openId, setOpenId] = useState(null);

  return (
    <div className="wf-mlist wf-mdsr-dates">
      {reports.map((r) => {
        const open = r.id === openId;
        const { labour, absent, completed } = dsrTotals(r);
        return (
          <div key={r.id} className={`wf-mdsr-date${open ? " open" : ""}`}>
            <button
              type="button"
              className="wf-mlist-row wf-mdsr-date-head"
              aria-expanded={open}
              aria-controls={`dsr-${r.id}`}
              onClick={() => setOpenId(open ? null : r.id)}
            >
              <span className="wf-mlist-icon">
                <MIcon name="calendar" size={17} />
              </span>
              <span className="wf-mdsr-date-text">
                <strong>{formatDate(r.report_date)}</strong>
                <span>{`${plural(r.items.length, "contractor", "contractors")} · ${plural(labour, "labour", "labour")}${absent ? ` · ${absent} absent` : ""}${completed ? ` · ${completed} completed` : ""}`}</span>
              </span>
              <span className="wf-mdsr-date-chev" aria-hidden="true">
                <MIcon name="chevron" size={16} />
              </span>
            </button>
            {open && (
              <div id={`dsr-${r.id}`} className="wf-mdsr-date-body">
                <p className="wf-dsr-by">{`Submitted by ${r.submitted_by_name || "—"} · ${formatDateTime(r.submitted_at)}`}</p>
                <DsrRows report={r} compact />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
