"use client";

// Tentative and final quotations on a lead (POST /api/admin/quotations/*):
// API paths, the form's lists and the totals shown while typing. The API calculates
// the saved amounts the same way (timberstone-api services/quotation.service.js)
// — this is only the live preview.

import { useApiData } from "./useApi";

export const QUOTATION_API = {
  master: "/api/admin/quotations/master",
  // Autocomplete: a category's products / a product's colours.
  products: "/api/admin/quotations/products",
  colors: "/api/admin/quotations/colors",
  tentative: "/api/admin/quotations/tentative",
  final: "/api/admin/quotations/final",
  // The add-on quotation of an add-on request ({ addon_request_id }).
  addon: "/api/admin/quotations/addon",
  revision: "/api/admin/quotations/revision",
  create: "/api/admin/quotations/create",
  update: "/api/admin/quotations/update",
  // The client's answer: approved / rejected / reopened (undo an approval).
  clientDecision: "/api/admin/quotations/client-decision",
  // Send the current (saved) version to the client — recorded for now,
  // WhatsApp later.
  sendToClient: "/api/admin/quotations/send-to-client",
};

// quotation_sends.channel — how a version reached the client.
export const SEND_CHANNEL_LABELS = { manual: "Sent by the team", whatsapp: "WhatsApp" };

// quotations.client_status (labels come from the master's client_statuses).
export const CLIENT_STATUS = { PENDING: "pending", APPROVED: "approved", REJECTED: "rejected" };
export const CLIENT_DECISION = { APPROVED: "approved", REJECTED: "rejected", REOPENED: "reopened" };

export function clientStatusTone(status) {
  return status === CLIENT_STATUS.APPROVED ? "done" : status === CLIENT_STATUS.REJECTED ? "idle" : "pending";
}

// A revision's internal approvals before the client (approval.discount_status
// / accounts_status — not_required / pending / approved / rejected).
export const INTERNAL_STATUS = { NOT_REQUIRED: "not_required", PENDING: "pending", APPROVED: "approved", REJECTED: "rejected" };
export const INTERNAL_STATUS_LABELS = {
  not_required: "Not needed",
  pending: "Waiting for approval",
  approved: "Approved",
  rejected: "Rejected",
};
export function internalStatusTone(status) {
  return status === INTERNAL_STATUS.APPROVED ? "done" : status === INTERNAL_STATUS.PENDING ? "pending" : status === INTERNAL_STATUS.REJECTED ? "risk" : "idle";
}

// quotation_type → its name and the endpoint that reads it. The final one
// is made from the site's measurement (the API refuses it before that); an
// add-on one from an add-on request (marked on site — lib/addons.js), read
// by the request's id. Tentative and Final quotations take line discounts
// (`discountLimit()`); add-on quotations never do.
export const QUOTATION_TYPES = {
  tentative: { value: "tentative", label: "Tentative Quotation", path: QUOTATION_API.tentative },
  final: { value: "final", label: "Final Quotation", path: QUOTATION_API.final },
  addon: { value: "addon", label: "Add-on Quotation", path: QUOTATION_API.addon },
};

/**
 * { categories, areas, gst_rate, discount: { enabled, max_tentative_pct,
 * max_final_pct, tentative_above_limit, accounts_approval } } for the quotation form (products and
 * colours are searched as the user types). `master` is null until loaded.
 */
export function useQuotationMaster() {
  const { data, error, reload } = useApiData(QUOTATION_API.master);
  return { master: data, error, reload };
}

const paise = (rupees) => Math.round((Number(rupees) || 0) * 100);

/**
 * The highest line discount % of quotation `type` without approval (the
 * master's `discount`), or null when its lines can't be discounted (turned
 * off, or an add-on quotation). Same rule as the API
 * (services/quotation.service.js discountLimit).
 */
export function discountLimit(discount, type) {
  if (!discount || !discount.enabled) return null;
  if (type === "tentative") return discount.max_tentative_pct;
  if (type === "final") return discount.max_final_pct;
  return null;
}

/**
 * True when quotation `type`'s limit is the most a line may have (Tentative,
 * unless Site Settings allows a higher discount with approval). Same rule as
 * the API (services/quotation.service.js discountCapped).
 */
export function discountCapped(discount, type) {
  return type === "tentative" && !discount?.tentative_above_limit;
}

/**
 * Lines [{ quantity, rate, discount_pct? }] with their discounts — each
 * line's own %, plus `wholePct` on every line (older revisions only had a
 * discount on the whole quotation): { amounts (quantity × rate), discounts,
 * gross, discountAmount, net } in rupees. Same rule as the API
 * (services/quotation.service.js discounted) — a quotation, or an order part.
 */
export function discounted(items, wholePct = 0) {
  const amounts = items.map((i) => Math.round((Number(i.quantity) || 0) * paise(i.rate)));
  const discounts = items.map((i, n) => Math.round((amounts[n] * ((Number(i.discount_pct) || 0) + (Number(wholePct) || 0))) / 100));
  const gross = amounts.reduce((a, b) => a + b, 0);
  const discount = discounts.reduce((a, b) => a + b, 0);
  return {
    amounts: amounts.map((a) => a / 100),
    discounts: discounts.map((d) => d / 100),
    gross: gross / 100,
    discountAmount: discount / 100,
    net: (gross - discount) / 100,
  };
}

/**
 * Totals for items [{ quantity, rate, discount_pct }] (strings or numbers):
 * each amount and line discount, subtotal (before discount), the discount
 * in all, total (subtotal − discount + freight), GST at gstRate %, grand
 * total (total + GST) and total area — in rupees. "Rounded Off" (the
 * rounded amount the customer pays) is entered separately and never added
 * to the grand total.
 */
export function quotationTotals(items, { freight, gstRate }) {
  const lines = discounted(items);
  const total = paise(lines.net) + paise(freight);
  const gst = Math.round((total * (Number(gstRate) || 0)) / 100);
  return {
    amounts: lines.amounts,
    discounts: lines.discounts,
    subtotal: lines.gross,
    discountAmount: lines.discountAmount,
    total: total / 100,
    gstAmount: gst / 100,
    grandTotal: (total + gst) / 100,
    totalArea: items.reduce((a, i) => a + paise(i.quantity), 0) / 100,
  };
}
