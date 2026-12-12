"use client";

// Handover — the last site step: the site's supervisor enters the final
// measurements (area names + final sq.ft per item of the approved
// quotations), gets the Handover Letter PDF filled with them for the
// client to sign, then sends it with the final measurement sheet and a
// photo of the signed letter. The site's Operation Head approves or
// rejects it on the panel's site page, then sends it to the client (for
// now a "sent" flag — WhatsApp later) and records the client's answer;
// client approved → the site is handed over and the handover payment is due. timberstone-api services/site.service.js
// (handoverResponse / handoverState), services/handoverPdf.service.js.

import { ALL_BRANCHES } from "./team";
import { useApiData } from "./useApi";

export { sqft } from "./materialRequests";

export const HANDOVER_API = {
  // Supervisor app.
  form: "/api/mobile/sites/handover/form",
  letter: "/api/mobile/sites/handover/letter",
  // multipart: site_id, handover_date, received_by, client_feedback, remark,
  // items (JSON), final_measurement, signed_letter.
  create: "/api/mobile/sites/handover/create",
  // Panel (the site's Operation Head): approve / reject, then send to the
  // client and record the client's answer ({ id, decision, comment }).
  decide: "/api/admin/sites/handover/decide",
  sendToClient: "/api/admin/sites/handover/send-to-client",
  clientDecision: "/api/admin/sites/handover/client-decision",
};

// Where a handover is — `stage` on each handover (labels: `stage_label`).
export const HANDOVER_STAGE = {
  PENDING: "pending",
  REJECTED: "rejected",
  TO_SEND: "to_send",
  WITH_CLIENT: "with_client",
  CLIENT_REJECTED: "client_rejected",
  HANDED_OVER: "handed_over",
};

// A stage as approved / rejected / pending — the banner's colour class.
export function handoverStageClass(stage) {
  if (stage === HANDOVER_STAGE.HANDED_OVER) return "approved";
  if (stage === HANDOVER_STAGE.REJECTED || stage === HANDOVER_STAGE.CLIENT_REJECTED) return "rejected";
  return "pending";
}

// A stage's badge tone.
export const handoverStageTone = (stage) => ({ approved: "done", rejected: "risk", pending: "pending" })[handoverStageClass(stage)];

// Waiting for someone (the Operation Head or the client) — not done, not rejected.
export const handoverOpen = (stage) => [HANDOVER_STAGE.PENDING, HANDOVER_STAGE.TO_SEND, HANDOVER_STAGE.WITH_CLIENT].includes(stage);

// The multipart file fields (PDF or photos, 1–5 each — the API's limits).
export const HANDOVER_FILES = {
  finalMeasurement: { field: "final_measurement", label: "Final Measurement Sheet", max: 5 },
  signedLetter: { field: "signed_letter", label: "Signed Handover Letter", max: 5 },
};

export const handoverHref = (siteId) => `/m/sites/${siteId}/handover`;

/**
 * The Supervisor app's handover form for a site: { can_request,
 * blocked_reason, latest, lines, handovers }.
 */
export function useHandoverForm(siteId) {
  return useApiData(siteId ? HANDOVER_API.form : null, { site_id: siteId }, { branchId: ALL_BRANCHES });
}
