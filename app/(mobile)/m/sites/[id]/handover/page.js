"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Badge, FieldError, LoadError } from "@/components/ui";
import ImageGallery from "@/components/ImageGallery";
import { useConfirm } from "@/components/ConfirmDialog";
import { MCard, MEmpty, MIcon, MSectionTitle } from "@/components/MobileUI";
import MPhotoPicker from "@/components/MPhotoPicker";
import { shareBase64File } from "@/lib/download";
import { formatDate, formatDateTime, todayDate } from "@/lib/format";
import { HANDOVER_API, HANDOVER_FILES, HANDOVER_STAGE, handoverStageTone, sqft, useHandoverForm } from "@/lib/handover";
import { ALL_BRANCHES } from "@/lib/team";
import { useSubmit } from "@/lib/useApi";

// Handover for one of the supervisor's sites (Supervisor app), from
// /api/mobile/sites/handover/form: the latest handover and its `stage`
// (pending for the Operation Head, with the client, handed over, or
// rejected by either with the reason)
// and — when it can be sent (`can_request`: the 50% work report approved,
// no delivery on the way, none pending / approved) — the form in three
// steps: 1. final measurements (area names + final sq.ft per item of the
// approved quotations), 2. the Handover Letter PDF filled with them
// (/handover/letter → share / print for the client's signature),
// 3. the final measurement sheet and the signed letter (PDF or photos) →
// /handover/create (multipart, confirmed). A rejected handover's figures
// are pre-filled to correct.
export default function MobileHandoverPage() {
  const { id } = useParams();
  const form = useHandoverForm(id);
  const f = form.data;
  const backHref = `/m/sites/${id}`;

  if (!f) {
    return (
      <div>
        <Link href={backHref} className="wf-mback">
          <MIcon name="back" size={16} /> Site
        </Link>
        {form.error?.status === 404 ? (
          <MEmpty icon="alert" title="Site not found" sub="It isn't one of your sites any more." />
        ) : form.error ? (
          <LoadError error={form.error} onRetry={form.reload} />
        ) : (
          <div className="wf-empty">Loading handover…</div>
        )}
      </div>
    );
  }

  const h = f.latest;

  return (
    <div>
      <Link href={backHref} className="wf-mback">
        <MIcon name="back" size={16} /> Site
      </Link>
      <h1 className="wf-mtitle">Handover</h1>
      <p className="wf-msub">Enter the final measurements, get the Handover Letter signed by the client, and send it — the Operation Head approves it.</p>

      {h && <HandoverCard h={h} />}

      {f.can_request ? (
        <HandoverForm siteId={id} lines={f.lines} previous={h} onSent={form.reload} />
      ) : (
        !h && <MEmpty icon="lock" title="Not yet" sub={f.blocked_reason} />
      )}
    </div>
  );
}

// The latest handover: status, figures, files and the Operation Head's answer.
function HandoverCard({ h }) {
  return (
    <MCard title={`Handover · ${formatDate(h.handover_date)}`} right={<Badge tone={handoverStageTone(h.stage)}>{h.stage_label}</Badge>}>
      <div>
        <span className="wf-mlabel">Sent</span>
        {`${formatDateTime(h.requested_at)} by ${h.requested_by_name || "—"}`}
      </div>
      <div>
        <span className="wf-mlabel">Final measurements</span>
        <ul className="wf-mhandover-lines">
          {h.items.map((i) => (
            <li key={i.id}>
              <span>
                <strong>{i.product_name}</strong>
                <span>{i.area_names}</span>
              </span>
              <span className="wf-mhandover-qty">
                <strong>{sqft(i.final_quantity)}</strong>
                <span>{`quoted ${sqft(i.quoted_quantity)}`}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="wf-mhandover-total">{`Total ${sqft(h.final_total)} · quoted ${sqft(h.quoted_total)}`}</div>
      </div>
      {Object.values(HANDOVER_FILES).map((kind) => (
        <div key={kind.field}>
          <span className="wf-mlabel">{kind.label}</span>
          <ImageGallery images={h.files[kind.field]} emptyLabel="None." caption={kind.label} />
        </div>
      ))}
      {h.letter_url && (
        <a className="wf-btn wf-mblock" href={h.letter_url} target="_blank" rel="noreferrer">
          <MIcon name="checklist" size={18} /> Handover Letter (PDF)
        </a>
      )}
      {h.remark && (
        <div className="wf-mnote">
          <span className="wf-mlabel">Your note</span>
          {h.remark}
        </div>
      )}
      {h.decided_at && (
        <div className="wf-mnote">
          <span className="wf-mlabel">{`${h.status_label} by ${h.decided_by_name || "—"} (Operation Head) · ${formatDateTime(h.decided_at)}`}</span>
          {h.decision_comment || null}
        </div>
      )}
      {h.sent_to_client_at && (
        <div>
          <span className="wf-mlabel">Sent to the client</span>
          {`${formatDateTime(h.sent_to_client_at)} by ${h.sent_to_client_by_name || "—"}`}
        </div>
      )}
      {h.client_decided_at && (
        <div className="wf-mnote">
          <span className="wf-mlabel">{`${h.stage === HANDOVER_STAGE.HANDED_OVER ? "Client approved" : "Client did not approve"} · ${formatDateTime(h.client_decided_at)}`}</span>
          {h.client_remark || null}
        </div>
      )}
    </MCard>
  );
}

// Rejected by the Operation Head or the client — the next one starts from it.
const wasRejected = (h) => Boolean(h) && (h.stage === HANDOVER_STAGE.REJECTED || h.stage === HANDOVER_STAGE.CLIENT_REJECTED);

// { [line id]: { area_names, final_quantity, remark } } — pre-filled from a
// rejected handover's figures, else empty.
function initialLines(lines, previous) {
  const before = new Map((wasRejected(previous) ? previous.items : []).map((i) => [i.quotation_item_id, i]));
  return Object.fromEntries(
    lines.map((l) => {
      const p = before.get(l.id);
      return [l.id, { area_names: p?.area_names || "", final_quantity: p ? String(p.final_quantity) : "", remark: p?.remark || "" }];
    })
  );
}

function HandoverForm({ siteId, lines, previous, onSent }) {
  const save = useSubmit();
  const [confirm, confirmDialog] = useConfirm();
  const rejected = wasRejected(previous);
  const [date, setDate] = useState(todayDate());
  const [values, setValues] = useState(() => initialLines(lines, previous));
  const [receivedBy, setReceivedBy] = useState(rejected ? previous.received_by || "" : "");
  const [feedback, setFeedback] = useState(rejected ? previous.client_feedback || "" : "");
  const [remark, setRemark] = useState("");
  const [sheet, setSheet] = useState([]);
  const [signed, setSigned] = useState([]);

  const setLine = (lineId, key, value) => setValues((v) => ({ ...v, [lineId]: { ...v[lineId], [key]: value } }));
  const lineError = (index, key) => save.fieldErrors[`items.${index}.${key}`];

  // What the letter prints and the handover saves.
  const letterBody = () => ({
    site_id: siteId,
    handover_date: date,
    received_by: receivedBy.trim() || undefined,
    client_feedback: feedback.trim() || undefined,
    items: lines.map((l) => ({
      quotation_item_id: l.id,
      area_names: values[l.id].area_names,
      final_quantity: values[l.id].final_quantity === "" ? null : Number(values[l.id].final_quantity),
      remark: values[l.id].remark.trim() || undefined,
    })),
  });

  async function getLetter() {
    const file = await save.post(HANDOVER_API.letter, letterBody(), { branchId: ALL_BRANCHES });
    if (file && file.content) await shareBase64File(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await confirm({
      title: "Send the handover?",
      message: "The final measurements, the measurement sheet and the signed letter go to the Operation Head for approval, then to the client. This can't be undone.",
      confirmLabel: "Send for Approval",
      tone: "primary",
    });
    if (!ok) return;
    const { items, ...fields } = letterBody();
    const body = new FormData();
    Object.entries(fields).forEach(([key, value]) => value !== undefined && body.append(key, value));
    body.append("items", JSON.stringify(items));
    if (remark.trim()) body.append("remark", remark.trim());
    sheet.forEach((file) => body.append(HANDOVER_FILES.finalMeasurement.field, file));
    signed.forEach((file) => body.append(HANDOVER_FILES.signedLetter.field, file));
    if (await save.upload(HANDOVER_API.create, body, { branchId: ALL_BRANCHES })) onSent();
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <MSectionTitle>{rejected ? "Send It Again" : "Hand Over the Site"}</MSectionTitle>

      <MCard title="1 · Final Measurements">
        <div className="wf-field">
          <label htmlFor="handover-date">Handover Date</label>
          <input
            id="handover-date"
            type="date"
            className="wf-input"
            required
            max={todayDate()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            disabled={save.submitting}
          />
          <FieldError>{save.fieldErrors.handover_date}</FieldError>
        </div>
        <ul className="wf-mhandover-form">
          {lines.map((l, index) => (
            <li key={l.id}>
              <div className="wf-mhandover-item">
                <strong>{l.product_name}</strong>
                <span>{[l.area_label, l.colour_pattern, `quoted ${sqft(l.quantity)}`].filter(Boolean).join(" · ")}</span>
              </div>
              <div className="wf-field">
                <label htmlFor={`handover-areas-${l.id}`}>Area Names</label>
                <input
                  id={`handover-areas-${l.id}`}
                  className="wf-input"
                  required
                  maxLength={500}
                  placeholder="e.g. Living room wall, Lobby"
                  value={values[l.id].area_names}
                  onChange={(e) => setLine(l.id, "area_names", e.target.value)}
                  disabled={save.submitting}
                />
                <FieldError>{lineError(index, "area_names")}</FieldError>
              </div>
              <div className="wf-field">
                <label htmlFor={`handover-qty-${l.id}`}>Final Sq.ft</label>
                <input
                  id={`handover-qty-${l.id}`}
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  className="wf-input"
                  required
                  placeholder={String(l.quantity)}
                  value={values[l.id].final_quantity}
                  onChange={(e) => setLine(l.id, "final_quantity", e.target.value)}
                  disabled={save.submitting}
                />
                <FieldError>{lineError(index, "final_quantity")}</FieldError>
              </div>
              <div className="wf-field">
                <label htmlFor={`handover-remark-${l.id}`}>Remark (optional)</label>
                <input
                  id={`handover-remark-${l.id}`}
                  className="wf-input"
                  maxLength={500}
                  value={values[l.id].remark}
                  onChange={(e) => setLine(l.id, "remark", e.target.value)}
                  disabled={save.submitting}
                />
                <FieldError>{lineError(index, "remark")}</FieldError>
              </div>
            </li>
          ))}
        </ul>
        <FieldError>{save.fieldErrors.items}</FieldError>
      </MCard>

      <MCard title="2 · Handover Letter">
        <div className="wf-field">
          <label htmlFor="handover-received-by">Received / Reviewed By (optional)</label>
          <input
            id="handover-received-by"
            className="wf-input"
            maxLength={150}
            placeholder="Client or their representative"
            value={receivedBy}
            onChange={(e) => setReceivedBy(e.target.value)}
            disabled={save.submitting}
          />
          <FieldError>{save.fieldErrors.received_by}</FieldError>
        </div>
        <div className="wf-field">
          <label htmlFor="handover-feedback">Client&apos;s Appreciation / Google Review (optional)</label>
          <textarea
            id="handover-feedback"
            className="wf-input"
            rows={2}
            maxLength={2000}
            placeholder="Leave blank for the client to write it on the letter"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            disabled={save.submitting}
          />
          <FieldError>{save.fieldErrors.client_feedback}</FieldError>
        </div>
        <p className="wf-msub">The letter is filled with the measurements above — print or share it, and get it signed by the client.</p>
        <button type="button" className="wf-btn wf-mblock" onClick={getLetter} disabled={save.submitting}>
          <MIcon name="checklist" size={18} /> Get Handover Letter (PDF)
        </button>
      </MCard>

      <MCard title="3 · Upload & Send">
        <MPhotoPicker
          id="handover-sheet"
          label={`${HANDOVER_FILES.finalMeasurement.label} (up to ${HANDOVER_FILES.finalMeasurement.max})`}
          hint="Photo or PDF of the final measurement sheet."
          files={sheet}
          onChange={(files) => setSheet(files.slice(0, HANDOVER_FILES.finalMeasurement.max))}
          required
          allowPdf
          disabled={save.submitting}
          error={save.fieldErrors[HANDOVER_FILES.finalMeasurement.field]}
        />
        <MPhotoPicker
          id="handover-signed"
          label={`${HANDOVER_FILES.signedLetter.label} (up to ${HANDOVER_FILES.signedLetter.max})`}
          hint="Photo or PDF of the letter signed by the client."
          files={signed}
          onChange={(files) => setSigned(files.slice(0, HANDOVER_FILES.signedLetter.max))}
          required
          allowPdf
          disabled={save.submitting}
          error={save.fieldErrors[HANDOVER_FILES.signedLetter.field]}
        />
        <div className="wf-field">
          <label htmlFor="handover-remark">Note (optional)</label>
          <textarea
            id="handover-remark"
            className="wf-input"
            rows={3}
            maxLength={2000}
            placeholder="e.g. Final coat done; site cleaned"
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            disabled={save.submitting}
          />
          <FieldError>{save.fieldErrors.remark}</FieldError>
        </div>
        <button type="submit" className="wf-btn primary wf-mblock" disabled={save.submitting}>
          <MIcon name="check" size={18} /> {save.submitting ? "Sending…" : "Send Handover for Approval"}
        </button>
      </MCard>
      {confirmDialog}
    </form>
  );
}
