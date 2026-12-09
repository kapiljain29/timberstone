"use client";

// Sending a quotation's current version to the client, inside its card on
// the lead page (POST /quotations/send-to-client, Quotations → Edit). For
// now it records that the team sent the PDF themselves (WhatsApp sending
// comes later — the same button will send it). Only a saved version whose
// internal approvals are through (`ready_for_client`); a draft shows a note
// to save it first. Every send of the version is listed; it can be sent
// again. The client's answer (QuotationClientDecision) is marked once it
// was sent (`sent_to_client`).

import { Alert, Detail, DetailGroup } from "@/components/ui";
import { useConfirm } from "@/components/ConfirmDialog";
import { formatDateTime } from "@/lib/format";
import { CLIENT_STATUS, QUOTATION_API, SEND_CHANNEL_LABELS } from "@/lib/quotation";
import { useCan } from "@/lib/roles";
import { ALL_BRANCHES } from "@/lib/team";
import { useSubmit } from "@/lib/useApi";

/**
 * quotation — the card's quotation; onSent(updated quotation).
 */
export default function QuotationSendToClient({ quotation: q, onSent }) {
  const can = useCan();
  const save = useSubmit({ fieldErrorsInToast: true });
  const [confirm, confirmDialog] = useConfirm();
  const current = q.revisions[0];
  const approved = q.client_status === CLIENT_STATUS.APPROVED;
  const sends = current.sends || [];

  if (q.has_draft) {
    return (
      <Alert tone="info">
        {`${current.ref_no} is a draft — it isn't sent for approval or to the client. Edit the draft and Save it when it is ready.`}
      </Alert>
    );
  }

  async function send() {
    const ok = await confirm({
      title: `Send ${current.ref_no} to the client?`,
      message:
        "WhatsApp sending isn't connected yet — share the PDF with the client yourself (download it above). This records that it was sent, so the client's answer can be marked.",
      confirmLabel: sends.length ? "Mark Sent Again" : "Mark Sent to Client",
      tone: "primary",
    });
    if (!ok) return;
    const updated = await save.post(QUOTATION_API.sendToClient, { id: q.id }, { branchId: ALL_BRANCHES });
    if (updated) onSent(updated);
  }

  const canSend = can("quotations.edit") && !approved && q.ready_for_client;

  return (
    <>
      <DetailGroup title="Sent to Client">
        <Detail label={current.ref_no}>
          {sends.length ? (
            <ul className="wf-list">
              {sends.map((x) => (
                <li key={x.id}>
                  <span>
                    <strong>{SEND_CHANNEL_LABELS[x.channel] || x.channel}</strong>
                    {x.sent_by_name ? ` · by ${x.sent_by_name}` : ""}
                    {x.sent_to ? ` · to ${x.sent_to}` : ""}
                    {x.remark ? ` · “${x.remark}”` : ""}
                  </span>
                  <span style={{ color: "var(--idle)", whiteSpace: "nowrap" }}>{formatDateTime(x.sent_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            "Not sent yet"
          )}
        </Detail>
      </DetailGroup>
      {!sends.length && q.ready_for_client && !approved && (
        <Alert tone="info">Send this version to the client — their answer can be marked once it is sent.</Alert>
      )}
      {canSend && (
        <div className="wf-actions-end">
          <button type="button" className={sends.length ? "wf-btn" : "wf-btn primary"} onClick={send} disabled={save.submitting}>
            {save.submitting ? "Sending…" : sends.length ? "Send Again" : "Send to Client"}
          </button>
        </div>
      )}
      {confirmDialog}
    </>
  );
}
