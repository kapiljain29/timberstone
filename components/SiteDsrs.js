"use client";

// A site's Daily Site Reports on the panel (POST /api/admin/sites/dsr),
// submitted by its supervisors from the Supervisor app — one per day, a
// row per contractor: labour on site, remaining days to complete, remark,
// photos. A date-wise list on the left (latest first, each day with its
// contractors · labour · absent · completed); clicking a date shows that
// day's report on the right — totals and a card per contractor. Read-only.

import { useState } from "react";
import { Badge, Box, LoadError, StatCard } from "@/components/ui";
import DsrRows, { dsrTotals, plural } from "@/components/DsrRows";
import { DSR_API } from "@/lib/dsr";
import { formatDate, formatDateTime } from "@/lib/format";
import { ALL_BRANCHES } from "@/lib/team";
import { useApiData } from "@/lib/useApi";

export default function SiteDsrs({ siteId }) {
  const list = useApiData(DSR_API.panel, { id: siteId, page: 1, limit: 100 }, { branchId: ALL_BRANCHES });
  // The day picked; null = the latest.
  const [reportId, setReportId] = useState(null);
  const reports = list.data?.items || [];
  const shown = reports.find((r) => r.id === reportId) || reports[0] || null;

  return (
    <Box
      title={`Daily Site Reports${list.data ? ` (${list.data.pagination.total})` : ""}`}
      right={reports[0] && <Badge tone="done">{`Last: ${formatDate(reports[0].report_date)}`}</Badge>}
    >
      <LoadError error={list.error} onRetry={list.reload} />
      {!list.data && list.loading ? (
        <div className="wf-empty">Loading DSRs…</div>
      ) : !shown ? (
        !list.error && (
          <div className="wf-empty">No DSR yet — the site&apos;s supervisor submits one a day from the Supervisor app once material reaches the site.</div>
        )
      ) : (
        <div className="wf-dsr-split">
          <nav className="wf-dsr-dates" aria-label="Report dates">
            {reports.map((r) => {
              const { labour, absent, completed } = dsrTotals(r);
              const active = r.id === shown.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-current={active ? "true" : undefined}
                  className={`wf-dsr-date${active ? " active" : ""}`}
                  onClick={() => setReportId(r.id)}
                >
                  <strong>{formatDate(r.report_date)}</strong>
                  <span>
                    {`${plural(r.items.length, "contractor", "contractors")} · ${plural(labour, "labour", "labour")}`}
                    {absent > 0 && <em>{` · ${absent} absent`}</em>}
                    {completed > 0 && <em className="done">{` · ${completed} completed`}</em>}
                  </span>
                </button>
              );
            })}
          </nav>
          <DsrReport report={shown} />
        </div>
      )}
    </Box>
  );
}

// One day's report: who / when, the day's totals, then a card per contractor.
function DsrReport({ report: r }) {
  const { labour, absent, longest, photos } = dsrTotals(r);

  return (
    <div className="wf-dsr">
      <div className="wf-dsr-head">
        <h3 className="wf-dsr-title">{`DSR — ${formatDate(r.report_date)}`}</h3>
        <span className="wf-sub">{`Submitted by ${r.submitted_by_name || "—"} · ${formatDateTime(r.submitted_at)}`}</span>
      </div>

      <div className="wf-cards wf-dsr-stats">
        <StatCard
          value={absent ? `${r.items.length - absent} / ${r.items.length}` : r.items.length}
          label={absent ? `Contractors present · ${absent} absent` : "Contractors"}
          color={absent ? "var(--red-text)" : undefined}
        />
        <StatCard value={labour} label="Labour on site" />
        <StatCard
          value={longest === 0 ? "Done" : plural(longest, "day", "days")}
          label="Longest to finish"
          color={longest === 0 ? "var(--green-text)" : undefined}
        />
        <StatCard value={photos} label="Photos" />
      </div>

      <DsrRows report={r} />
    </div>
  );
}
