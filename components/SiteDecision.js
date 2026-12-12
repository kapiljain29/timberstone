"use client";

// Approving / rejecting something a site's supervisor sent for the
// Operation Head's approval (50% work completed, handover) — the panel's
// site page banners. Approve is confirmed; Reject opens a dialog for the
// reason (required), then is confirmed. Material requests have their own
// (`useMaterialRequestDecision`, shared with the Material Requests screen).
//
//   const decision = useSiteDecision(API.decide, onDecided);
//   decision.approve(id, { title, message });
//   decision.reject(id, { title, message, placeholder, label? });
//   {decision.dialogs}

import { useState } from "react";
import { FieldError } from "@/components/ui";
import Modal from "@/components/Modal";
import { useConfirm } from "@/components/ConfirmDialog";
import { ALL_BRANCHES } from "@/lib/team";
import { useSubmit } from "@/lib/useApi";

const DECISION = { APPROVE: "approve", REJECT: "reject" };

/**
 * decidePath — the `/decide` endpoint ({ id, decision, comment });
 * onDecided(approved) — after a decision is saved.
 */
export function useSiteDecision(decidePath, onDecided) {
  const save = useSubmit();
  const [confirm, confirmDialog] = useConfirm();
  // { id, title, message, placeholder, label } while the reject dialog is open.
  const [rejecting, setRejecting] = useState(null);
  const [comment, setComment] = useState("");

  async function send(id, decision) {
    const done = await save.post(decidePath, { id, decision, comment: comment.trim() || undefined }, { branchId: ALL_BRANCHES });
    if (done) {
      setRejecting(null);
      setComment("");
      onDecided(decision === DECISION.APPROVE);
    }
  }

  async function approve(id, { title, message }) {
    if (await confirm({ title, message, confirmLabel: "Approve", tone: "primary" })) send(id, DECISION.APPROVE);
  }

  async function submitReject(e) {
    e.preventDefault();
    if (await confirm({ title: rejecting.title, message: rejecting.message, confirmLabel: "Reject" })) send(rejecting.id, DECISION.REJECT);
  }

  const close = () => {
    setRejecting(null);
    setComment("");
    save.reset();
  };

  const dialogs = (
    <>
      {rejecting && (
        <Modal title={rejecting.title.replace(/\?$/, "")} onClose={close} wide>
          <form onSubmit={submitReject} noValidate>
            <div className="wf-field">
              <label htmlFor="site-reject-comment">{rejecting.label || "Why reject it?"}</label>
              <textarea
                id="site-reject-comment"
                className="wf-input"
                rows={3}
                maxLength={2000}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={rejecting.placeholder}
                disabled={save.submitting}
              />
              <FieldError>{save.fieldErrors.comment}</FieldError>
            </div>
            <div className="wf-actions-end">
              <button type="button" className="wf-btn" onClick={close} disabled={save.submitting}>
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
    </>
  );

  return { approve, reject: (id, texts) => setRejecting({ id, ...texts }), submitting: save.submitting, dialogs };
}
