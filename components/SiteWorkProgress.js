"use client";

// The site page's 50% work completed banner (panel), above the tabs so
// every user sees it: the latest report from `/sites/details`
// `work_progress` — waiting for approval (the supervisor's note and
// photos), approved, or rejected (the reason). The site's Operation Head
// (or a Super Admin — `can_decide`) approves it (confirmed) or rejects it
// with a reason (dialog, then confirmed) → /sites/work-progress/decide;
// the supervisor, and on approval the order team (progress payment due),
// are notified.

import { useState } from "react";
import { FieldError } from "@/components/ui";
import ImageGallery from "@/components/ImageGallery";
import Modal from "@/components/Modal";
import { useConfirm } from "@/components/ConfirmDialog";
import { formatDateTime } from "@/lib/format";
import { ALL_BRANCHES } from "@/lib/team";
import { useSubmit } from "@/lib/useApi";
import { WORK_PROGRESS_API, WORK_PROGRESS_DECISION, WORK_PROGRESS_STATUS } from "@/lib/workProgress";

export default function SiteWorkProgress({ progress, onDecided }) {
  const save = useSubmit();
  const [confirm, confirmDialog] = useConfirm();
  const [rejecting, setRejecting] = useState(false);
  const [comment, setComment] = useState("");
  const p = progress?.latest;
  if (!p) return null;

  const who = p.requested_by_name || "the supervisor";

  async function send(decision) {
    const done = await save.post(WORK_PROGRESS_API.decide, { id: p.id, decision, comment: comment.trim() || undefined }, { branchId: ALL_BRANCHES });
    if (done) {
      setRejecting(false);
      setComment("");
      onDecided();
    }
  }

  async function approve() {
    const ok = await confirm({
      title: `Approve ${p.milestone_label.toLowerCase()}?`,
      message: `Reported by ${who}. The supervisor and the order team are notified — the progress payment becomes due. This can't be undone.`,
      confirmLabel: "Approve",
      tone: "primary",
    });
    if (ok) send(WORK_PROGRESS_DECISION.APPROVE);
  }

  async function submitReject(e) {
    e.preventDefault();
    const ok = await confirm({
      title: `Reject ${p.milestone_label.toLowerCase()}?`,
      message: `${who} is told your reason and can report it again later. This can't be undone.`,
      confirmLabel: "Reject",
    });
    if (ok) send(WORK_PROGRESS_DECISION.REJECT);
  }

  const closeReject = () => {
    setRejecting(false);
    setComment("");
    save.reset();
  };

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
            <button type="button" className="wf-btn" onClick={() => setRejecting(true)} disabled={save.submitting}>
              Reject
            </button>
            <button type="button" className="wf-btn primary" onClick={approve} disabled={save.submitting}>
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

      {rejecting && (
        <Modal title={`Reject — ${p.milestone_label}`} onClose={closeReject} wide>
          <form onSubmit={submitReject} noValidate>
            <div className="wf-field">
              <label htmlFor="wp-reject-comment">Why reject it?</label>
              <textarea
                id="wp-reject-comment"
                className="wf-input"
                rows={3}
                maxLength={2000}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="e.g. Texture isn't started on the exterior walls yet"
                disabled={save.submitting}
              />
              <FieldError>{save.fieldErrors.comment}</FieldError>
            </div>
            <div className="wf-actions-end">
              <button type="button" className="wf-btn" onClick={closeReject} disabled={save.submitting}>
                Cancel
              </button>
              <button type="submit" className="wf-btn primary" disabled={save.submitting}>
                Reject
              </button>
            </div>
          </form>
        </Modal>
      )}
      {confirmDialog}
    </section>
  );
}
