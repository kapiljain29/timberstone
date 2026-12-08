"use client";

// Closing an add-on request without a quotation (e.g. the client doesn't
// want the work) — shared by the site page's Add-on Work tab and the
// Add-on Work screen (POST /api/admin/addons/close, Add-on Work → Close —
// `can_close`). Opens a dialog for the reason (required), then confirms.
// The supervisor who marked it and the site's Operation Head are told.
//
//   const closing = useAddonClose(list.reload);
//   <button onClick={() => closing.open(r)}>Close</button>
//   {closing.dialogs}

import { useState } from "react";
import { FieldError } from "@/components/ui";
import Modal from "@/components/Modal";
import { useConfirm } from "@/components/ConfirmDialog";
import { ADDON_API, addonItemLabel, addonsChanged } from "@/lib/addons";
import { ALL_BRANCHES } from "@/lib/team";
import { useSubmit } from "@/lib/useApi";

const itemsText = (r) => r.items.map(addonItemLabel).join(", ");

/**
 * onClosed(request) — after a request is closed.
 */
export function useAddonClose(onClosed) {
  const save = useSubmit();
  const [confirm, confirmDialog] = useConfirm();
  const [closing, setClosing] = useState(null);
  const [reason, setReason] = useState("");

  const close = () => {
    setClosing(null);
    setReason("");
    save.reset();
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const r = closing;
    const ok = await confirm({
      title: `Close the add-on work for ${r.site_code || "this site"}?`,
      message: `${itemsText(r)}. No add-on quotation will be made for it; ${r.requested_by_name || "the supervisor"} and the site's Operation Head are told your reason. This can't be undone — the supervisor can mark it again.`,
      confirmLabel: "Close Request",
    });
    if (!ok) return;
    const done = await save.post(ADDON_API.close, { id: r.id, reason: reason.trim() }, { branchId: ALL_BRANCHES });
    if (done) {
      close();
      addonsChanged();
      onClosed(r);
    }
  }

  const dialogs = (
    <>
      {closing && (
        <Modal title={`Close Add-on Work — ${closing.site_code || closing.requested_by_name || "Site"}`} onClose={close} wide>
          <form onSubmit={handleSubmit} noValidate>
            <p className="wf-sub">{itemsText(closing)}</p>
            <div className="wf-field">
              <label htmlFor="addon-close-reason">Why close it?</label>
              <textarea
                id="addon-close-reason"
                className="wf-input"
                rows={3}
                maxLength={2000}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. The client doesn't want the boundary wall done now"
                disabled={save.submitting}
              />
              <FieldError>{save.fieldErrors.reason}</FieldError>
            </div>
            <div className="wf-actions-end">
              <button type="button" className="wf-btn" onClick={close} disabled={save.submitting}>
                Cancel
              </button>
              <button type="submit" className="wf-btn primary" disabled={save.submitting}>
                Close Request
              </button>
            </div>
          </form>
        </Modal>
      )}
      {confirmDialog}
    </>
  );

  return { open: setClosing, submitting: save.submitting, dialogs };
}
