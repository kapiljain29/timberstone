"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { FieldError, LoadError } from "@/components/ui";
import DsrDateList from "@/components/DsrDateList";
import { useConfirm } from "@/components/ConfirmDialog";
import { MCard, MEmpty, MIcon, MSectionTitle } from "@/components/MobileUI";
import MPhotoPicker from "@/components/MPhotoPicker";
import { DSR_API, DSR_ROW_MAX_IMAGES, contractorLabel, dsrImageField, useDsrForm, useSiteDsrs } from "@/lib/dsr";
import { formatDate } from "@/lib/format";
import { ALL_BRANCHES } from "@/lib/team";
import { useSubmit } from "@/lib/useApi";

// One DSR site (Supervisor app): today's Daily Site Report form — a row for
// every contractor of the site (POST /api/mobile/sites/dsr/form), each with
// the contractor (dropdown of the site's contractors — the same one may be
// picked on several rows), number of labour, remaining days, remark and
// photos. Each row is Working, Absent (didn't work today: no labour or
// photos, the reason required) or Complete (work complete as of today: no
// remaining days, labour optional; the contractor leaves the next form) →
// /api/mobile/sites/dsr/create (multipart) — and the site's earlier
// reports (/dsr/list). One DSR per site per day.
export default function MobileSiteDsrPage() {
  const { id } = useParams();
  const form = useDsrForm(id);
  const reports = useSiteDsrs(id);
  const d = form.data;

  function onSubmitted() {
    form.reload();
    reports.reload();
  }

  return (
    <div>
      <Link href="/m/dsr" className="wf-mback">
        <MIcon name="back" size={16} /> DSR
      </Link>
      <h1 className="wf-mtitle">Daily Site Report</h1>

      {!d ? (
        form.error?.status === 404 ? (
          <MEmpty icon="alert" title="Site not found" sub="It isn't one of your sites, or no material has reached it yet." />
        ) : form.error ? (
          <LoadError error={form.error} onRetry={form.reload} />
        ) : (
          <div className="wf-empty">Loading…</div>
        )
      ) : (
        <>
          <p className="wf-msub">{`${d.site.site_code} · ${d.site.site_name} · ${formatDate(d.report_date)}`}</p>
          {d.submitted_today ? (
            <MEmpty icon="check" title="Today's DSR is submitted" sub="Come back tomorrow for the next one." />
          ) : d.contractors.length === 0 && d.completed_count > 0 ? (
            <MEmpty icon="check" title="All contractors' work is complete" sub="Every contractor on this site is marked complete — there's nothing to report." />
          ) : d.contractors.length === 0 ? (
            <MEmpty
              icon="lock"
              title="No contractors yet"
              sub="The Operation Head adds the site's contractors on the panel. You can submit the DSR once they are added."
            />
          ) : (
            <DsrForm key={d.report_date} siteId={id} reportDate={d.report_date} contractors={d.contractors} onSubmitted={onSubmitted} />
          )}

          {reports.data?.items.length > 0 && <MSectionTitle>{`Reports (${reports.data.pagination.total})`}</MSectionTitle>}
          <LoadError error={reports.error} onRetry={reports.reload} />
          {reports.data?.items.length > 0 && <DsrDateList reports={reports.data.items} />}
        </>
      )}
    </div>
  );
}

// A row's status today: working, absent (no labour or photos, a reason)
// or complete (as of today — no remaining days, labour optional; not in the next form).
const ROW_STATUSES = [
  { value: "working", label: "Working" },
  { value: "absent", label: "Absent" },
  { value: "complete", label: "Complete" },
];

// Today's report: a row per contractor, prefilled with that contractor.
function DsrForm({ siteId, reportDate, contractors, onSubmitted }) {
  const save = useSubmit();
  const [confirm, confirmDialog] = useConfirm();
  const [rows, setRows] = useState(() =>
    contractors.map((c) => ({
      site_contractor_id: c.id,
      status: "working",
      labour_count: "",
      remaining_days: "",
      remark: "",
      files: [],
    }))
  );
  const setRow = (index, field, value) => setRows((list) => list.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  // Absent drops labour and photos; complete drops remaining days.
  const setStatus = (index, status) =>
    setRows((list) =>
      list.map((r, i) =>
        i === index
          ? {
              ...r,
              status,
              ...(status === "absent" ? { labour_count: "", files: [] } : {}),
              ...(status === "complete" ? { remaining_days: "" } : {}),
            }
          : r
      )
    );
  const count = (status) => rows.filter((r) => r.status === status).length;
  const nameOf = (id) => contractors.find((c) => c.id === id)?.contractor_name || "This contractor";
  // A row's error from the API: items.<row>.<field>.
  const rowError = (index, field) => save.fieldErrors[`items.${index}.${field}`];
  const toNumber = (value) => (value === "" ? null : Number(value));

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await confirm({
      title: `Submit the DSR for ${formatDate(reportDate)}?`,
      message: [
        `${rows.length} ${rows.length === 1 ? "row" : "rows"} will be sent${count("absent") ? ` (${count("absent")} absent)` : ""}.`,
        count("complete") ? `${count("complete")} marked complete today — they won't be in the next DSR form.` : null,
        "It can't be edited afterwards, and only one DSR can be submitted per day.",
      ]
        .filter(Boolean)
        .join(" "),
      confirmLabel: "Submit DSR",
      tone: "primary",
    });
    if (!ok) return;
    const body = new FormData();
    body.append("site_id", siteId);
    // [{ site_contractor_id, is_absent, is_completed, labour_count, remaining_days, remark }] as JSON text (multipart).
    body.append(
      "items",
      JSON.stringify(
        rows.map((r) => ({
          site_contractor_id: r.site_contractor_id,
          // Complete may leave labour blank (the API saves 0).
          ...(r.status === "absent" ? { is_absent: true } : { labour_count: toNumber(r.labour_count) }),
          ...(r.status === "complete" ? { is_completed: true } : { remaining_days: toNumber(r.remaining_days) }),
          ...(r.remark.trim() ? { remark: r.remark.trim() } : {}),
        }))
      )
    );
    rows.forEach((r, i) => r.status !== "absent" && r.files.forEach((file) => body.append(dsrImageField(i), file)));
    if (await save.upload(DSR_API.create, body, { branchId: ALL_BRANCHES })) onSubmitted();
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {rows.map((row, i) => (
        <MCard key={i} title={`Contractor ${i + 1}`}>
          <div className="wf-mrowstatus" role="radiogroup" aria-label={`Contractor ${i + 1} today`}>
            {ROW_STATUSES.map((st) => (
              <button
                key={st.value}
                type="button"
                role="radio"
                aria-checked={row.status === st.value}
                className={`wf-mrowstatus-opt ${st.value}${row.status === st.value ? " on" : ""}`}
                onClick={() => setStatus(i, st.value)}
                disabled={save.submitting}
              >
                {st.label}
              </button>
            ))}
          </div>
          <FieldError>{rowError(i, "is_completed")}</FieldError>
          <div className="wf-field">
            <label htmlFor={`dsr-contractor-${i}`}>Contractor</label>
            <select
              id={`dsr-contractor-${i}`}
              required
              className="wf-select"
              value={row.site_contractor_id}
              onChange={(e) => setRow(i, "site_contractor_id", e.target.value)}
              disabled={save.submitting}
            >
              {contractors.map((c) => (
                <option key={c.id} value={c.id}>
                  {contractorLabel(c)}
                </option>
              ))}
            </select>
            <FieldError>{rowError(i, "site_contractor_id")}</FieldError>
          </div>
          {row.status === "absent" && <p className="wf-mrow-note absent">Absent today — no labour or photos. Write the reason below.</p>}
          {row.status === "complete" && (
            <p className="wf-mrow-note complete">{`Marked complete today — ${nameOf(row.site_contractor_id)} won't be in the next DSR form. Fill labour only if they worked today.`}</p>
          )}
          {row.status !== "absent" && (
            <div className="wf-field">
              <label htmlFor={`dsr-labour-${i}`}>{row.status === "complete" ? "No. of Labour today (optional)" : "No. of Labour"}</label>
              <input
                id={`dsr-labour-${i}`}
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                required={row.status !== "complete"}
                className="wf-input"
                placeholder={row.status === "complete" ? "Blank = 0" : "e.g. 4"}
                value={row.labour_count}
                onChange={(e) => setRow(i, "labour_count", e.target.value)}
                disabled={save.submitting}
              />
              <FieldError>{rowError(i, "labour_count")}</FieldError>
            </div>
          )}
          {row.status !== "complete" && (
            <div className="wf-field">
              <label htmlFor={`dsr-days-${i}`}>Remaining Days to Complete</label>
              <input
                id={`dsr-days-${i}`}
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                required
                className="wf-input"
                placeholder="e.g. 6"
                value={row.remaining_days}
                onChange={(e) => setRow(i, "remaining_days", e.target.value)}
                disabled={save.submitting}
              />
              <FieldError>{rowError(i, "remaining_days")}</FieldError>
            </div>
          )}
          <div className="wf-field">
            <label htmlFor={`dsr-remark-${i}`}>{row.status === "absent" ? "Reason for Absence" : "Remark"}</label>
            <textarea
              id={`dsr-remark-${i}`}
              className="wf-input"
              rows={2}
              maxLength={2000}
              required={row.status === "absent"}
              placeholder={
                row.status === "absent"
                  ? "e.g. Contractor didn't come — waiting for primer"
                  : row.status === "complete"
                    ? "e.g. Final coat done, area cleaned"
                    : "e.g. Base coat done on the living room wall"
              }
              value={row.remark}
              onChange={(e) => setRow(i, "remark", e.target.value)}
              disabled={save.submitting}
            />
            <FieldError>{rowError(i, "remark")}</FieldError>
          </div>
          {row.status !== "absent" && (
            <MPhotoPicker
              id={`dsr-photos-${i}`}
              label={`Photos (optional, up to ${DSR_ROW_MAX_IMAGES})`}
              files={row.files}
              onChange={(files) => setRow(i, "files", files.slice(0, DSR_ROW_MAX_IMAGES))}
              disabled={save.submitting}
              error={save.fieldErrors[dsrImageField(i)]}
            />
          )}
        </MCard>
      ))}
      {/* Errors about the rows as a whole (e.g. a contractor taken off the site). */}
      <FieldError>{save.fieldErrors.items}</FieldError>
      <button type="submit" className="wf-btn primary wf-mblock" disabled={save.submitting}>
        <MIcon name="check" size={18} /> {save.submitting ? "Submitting…" : "Submit DSR"}
      </button>
      {confirmDialog}
    </form>
  );
}
