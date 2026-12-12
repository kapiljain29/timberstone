"use client";

// The site page's Handover banner (panel), above the tabs so every user
// sees it: the latest handover from `/sites/details` `handover` — the
// supervisor's final measurements (quoted vs final sq.ft per item), the
// final measurement sheet and the Handover Letter signed by the client,
// the generated letter PDF, and where it is (`stage`):
//   1. pending — the site's Operation Head (or a Super Admin —
//      `can_decide`) approves (confirmed) or rejects it with a reason →
//      /sites/handover/decide;
//   2. to send / with the client — they (`can_client`) mark it sent to
//      the client (confirmed; for now the team shares the letter
//      themselves, WhatsApp later; Send Again allowed) →
//      /sites/handover/send-to-client, then record the client's answer:
//      Client Approved (confirmed) / Not Approved (client's reason) →
//      /sites/handover/client-decision;
//   3. handed over (client approved — the handover payment is due), or
//      rejected by either (the supervisor sends a corrected one).
// Both decisions go through `useSiteDecision`. While nobody has to act,
// the details fold away under a summary.

import { DataTable } from "@/components/ui";
import ImageGallery from "@/components/ImageGallery";
import { useConfirm } from "@/components/ConfirmDialog";
import { useSiteDecision } from "@/components/SiteDecision";
import { formatDate, formatDateTime } from "@/lib/format";
import { HANDOVER_API, HANDOVER_FILES, HANDOVER_STAGE, handoverStageClass, sqft } from "@/lib/handover";
import { ALL_BRANCHES } from "@/lib/team";
import { useSubmit } from "@/lib/useApi";

// "+12.5 sq.ft" / "−3 sq.ft" / "—" (final − quoted).
function difference(final, quoted) {
  const diff = Math.round((final - quoted) * 100) / 100;
  if (!diff) return "—";
  return `${diff > 0 ? "+" : "−"}${sqft(Math.abs(diff))}`;
}

export default function SiteHandover({ handover, onDecided }) {
  const decision = useSiteDecision(HANDOVER_API.decide, onDecided);
  const client = useSiteDecision(HANDOVER_API.clientDecision, onDecided);
  const send = useSubmit({ fieldErrorsInToast: true });
  const [confirm, confirmDialog] = useConfirm();
  const h = handover?.latest;
  if (!h) return null;

  const who = h.requested_by_name || "the supervisor";
  const busy = decision.submitting || client.submitting || send.submitting;
  const sent = h.stage === HANDOVER_STAGE.WITH_CLIENT;
  // Someone still has to act: show the details open.
  const open = [HANDOVER_STAGE.PENDING, HANDOVER_STAGE.TO_SEND, HANDOVER_STAGE.WITH_CLIENT].includes(h.stage);

  async function sendToClient() {
    const ok = await confirm({
      title: sent ? "Send the handover to the client again?" : "Mark the handover as sent to the client?",
      message:
        "Share the Handover Letter with the client yourself (WhatsApp sending comes later) — this records that it was sent. Then record the client's answer here.",
      confirmLabel: sent ? "Mark Sent Again" : "Mark as Sent",
      tone: "primary",
    });
    if (ok && (await send.post(HANDOVER_API.sendToClient, { id: h.id }, { branchId: ALL_BRANCHES }))) onDecided();
  }

  const details = (
    <>
      <DataTable
        columns={["Product", "Area Names", "Quoted", "Final", "Difference", "Remark"]}
        align={[null, null, "right", "right", "right", null]}
        rows={[
          ...h.items.map((i) => [
            <span key="p">
              <strong>{i.product_name}</strong>
              <br />
              <span className="wf-sub">{[i.area_label, i.colour_pattern].filter(Boolean).join(" · ")}</span>
            </span>,
            i.area_names,
            sqft(i.quoted_quantity),
            <strong key="f">{sqft(i.final_quantity)}</strong>,
            difference(i.final_quantity, i.quoted_quantity),
            i.remark || "—",
          ]),
          [<strong key="t">Total</strong>, "", sqft(h.quoted_total), <strong key="ft">{sqft(h.final_total)}</strong>, difference(h.final_total, h.quoted_total), ""],
        ]}
      />
      <div className="wf-handover-files">
        {Object.values(HANDOVER_FILES).map((kind) => (
          <div key={kind.field} className="wf-field">
            <label>{`${kind.label} (${h.files[kind.field].length})`}</label>
            <ImageGallery images={h.files[kind.field]} emptyLabel="None." caption={`${kind.label} — ${who}`} />
          </div>
        ))}
      </div>
      {(h.received_by || h.client_feedback) && (
        <p className="wf-progress-banner-note">
          {[h.received_by && `Received / reviewed by: ${h.received_by}`, h.client_feedback && `Client's appreciation: ${h.client_feedback}`]
            .filter(Boolean)
            .join("\n")}
        </p>
      )}
    </>
  );

  // Who did what so far, one line each.
  const history = [
    `Handover date ${formatDate(h.handover_date)} · sent by ${who} · ${formatDateTime(h.requested_at)}`,
    h.decided_at && `${h.status_label} by ${h.decided_by_name || "—"} (Operation Head) · ${formatDateTime(h.decided_at)}`,
    h.sent_to_client_at &&
      `Sent to the client by ${h.sent_to_client_by_name || "—"} · ${formatDateTime(h.sent_to_client_at)}${h.send_count > 1 ? ` (${h.send_count} times)` : ""}`,
    h.client_decided_at &&
      `${h.stage === HANDOVER_STAGE.HANDED_OVER ? "Client approved" : "Client did not approve"} — recorded by ${h.client_decided_by_name || "—"} · ${formatDateTime(h.client_decided_at)}`,
  ].filter(Boolean);

  return (
    <section className={`wf-progress-banner ${handoverStageClass(h.stage)}`} aria-label="Handover">
      <div className="wf-progress-banner-head">
        <div>
          <strong>{`Handover — ${h.stage_label}`}</strong>
          {history.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>
        <div className="wf-btn-row">
          {h.letter_url && (
            <a className="wf-btn" href={h.letter_url} target="_blank" rel="noreferrer">
              Handover Letter (PDF) ↗
            </a>
          )}
          {handover.can_decide && (
            <>
              <button
                type="button"
                className="wf-btn"
                disabled={busy}
                onClick={() =>
                  decision.reject(h.id, {
                    title: "Reject the handover?",
                    message: `${who} is told your reason and can send the handover again. This can't be undone.`,
                    placeholder: "e.g. Lobby sq.ft doesn't match the measurement sheet — re-measure it",
                  })
                }
              >
                Reject
              </button>
              <button
                type="button"
                className="wf-btn primary"
                disabled={busy}
                onClick={() =>
                  decision.approve(h.id, {
                    title: "Approve the handover?",
                    message: `Final ${sqft(h.final_total)} (quoted ${sqft(h.quoted_total)}), sent by ${who}. Next you send it to the client for their approval. This can't be undone.`,
                  })
                }
              >
                Approve
              </button>
            </>
          )}
          {handover.can_client && (
            <>
              <button type="button" className={sent ? "wf-btn" : "wf-btn primary"} disabled={busy} onClick={sendToClient}>
                {sent ? "Send Again" : "Send to Client"}
              </button>
              {sent && (
                <>
                  <button
                    type="button"
                    className="wf-btn"
                    disabled={busy}
                    onClick={() =>
                      client.reject(h.id, {
                        title: "Client did not approve the handover?",
                        message: `${who} and the Operation Head are told the client's reason; the supervisor sends a corrected handover. This can't be undone.`,
                        placeholder: "e.g. Client wants the lobby touch-up done before signing off",
                        label: "Client's reason",
                      })
                    }
                  >
                    Not Approved
                  </button>
                  <button
                    type="button"
                    className="wf-btn primary"
                    disabled={busy}
                    onClick={() =>
                      client.approve(h.id, {
                        title: "Client approved the handover?",
                        message: "The site is marked handed over, and the supervisor and the order team are told the handover payment is due. This can't be undone.",
                      })
                    }
                  >
                    Client Approved
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
      {h.remark && <p className="wf-progress-banner-note">{`Supervisor's note: ${h.remark}`}</p>}
      {h.decision_comment && (
        <p className="wf-progress-banner-note">{`${h.stage === HANDOVER_STAGE.REJECTED ? "Reason" : "Operation Head's note"}: ${h.decision_comment}`}</p>
      )}
      {h.client_remark && (
        <p className="wf-progress-banner-note">{`${h.stage === HANDOVER_STAGE.CLIENT_REJECTED ? "Client's reason" : "Client's note"}: ${h.client_remark}`}</p>
      )}
      {open ? (
        details
      ) : (
        <details className="wf-handover-details">
          <summary>{`Final measurements · ${sqft(h.final_total)} (quoted ${sqft(h.quoted_total)})`}</summary>
          {details}
        </details>
      )}
      {decision.dialogs}
      {client.dialogs}
      {confirmDialog}
    </section>
  );
}
