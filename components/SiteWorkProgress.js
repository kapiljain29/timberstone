"use client";

// The site page's 50% work completed banner (panel), above the tabs so
// every user sees it: the latest report from `/sites/details`
// `work_progress` — waiting for approval (the supervisor's note and
// photos), approved, or rejected (the reason). The site's Operation Head
// (or a Super Admin — `can_decide`) approves it (confirmed) or rejects it
// with a reason (dialog, then confirmed) → /sites/work-progress/decide
// (`useSiteDecision`); the supervisor, and on approval the order team
// (progress payment due), are notified.

import ImageGallery from "@/components/ImageGallery";
import { useSiteDecision } from "@/components/SiteDecision";
import { formatDateTime } from "@/lib/format";
import { WORK_PROGRESS_API, WORK_PROGRESS_STATUS } from "@/lib/workProgress";

export default function SiteWorkProgress({ progress, onDecided }) {
  const decision = useSiteDecision(WORK_PROGRESS_API.decide, onDecided);
  const p = progress?.latest;
  if (!p) return null;

  const who = p.requested_by_name || "the supervisor";
  const label = p.milestone_label.toLowerCase();

  return (
    <section className={`wf-progress-banner ${p.request_status}`} aria-label={p.milestone_label}>
      <div className="wf-progress-banner-head">
        <div>
          <strong>
            {p.request_status === WORK_PROGRESS_STATUS.PENDING
              ? `${p.milestone_label} — pending for approval`
              : p.request_status === WORK_PROGRESS_STATUS.APPROVED
                ? `${p.milestone_label} — approved`
                : `${p.milestone_label} — rejected`}
          </strong>
          <span>
            {`Reported by ${who} · ${formatDateTime(p.requested_at)}`}
            {p.decided_at && ` · ${p.status_label} by ${p.decided_by_name || "—"} · ${formatDateTime(p.decided_at)}`}
          </span>
        </div>
        {progress.can_decide && (
          <div className="wf-btn-row">
            <button
              type="button"
              className="wf-btn"
              disabled={decision.submitting}
              onClick={() =>
                decision.reject(p.id, {
                  title: `Reject ${label}?`,
                  message: `${who} is told your reason and can report it again later. This can't be undone.`,
                  placeholder: "e.g. Texture isn't started on the exterior walls yet",
                })
              }
            >
              Reject
            </button>
            <button
              type="button"
              className="wf-btn primary"
              disabled={decision.submitting}
              onClick={() =>
                decision.approve(p.id, {
                  title: `Approve ${label}?`,
                  message: `Reported by ${who}. The supervisor and the order team are notified — the progress payment becomes due. This can't be undone.`,
                })
              }
            >
              Approve
            </button>
          </div>
        )}
      </div>
      {p.remark && <p className="wf-progress-banner-note">{`Supervisor's note: ${p.remark}`}</p>}
      {p.decision_comment && <p className="wf-progress-banner-note">{`${p.request_status === WORK_PROGRESS_STATUS.REJECTED ? "Reason" : "Note"}: ${p.decision_comment}`}</p>}
      {p.request_status === WORK_PROGRESS_STATUS.PENDING && p.photos.length > 0 && (
        <div className="wf-dsr-photos">
          <ImageGallery images={p.photos} caption={`${p.milestone_label} — reported by ${who}`} description={p.remark || undefined} />
        </div>
      )}
      {decision.dialogs}
    </section>
  );
}
