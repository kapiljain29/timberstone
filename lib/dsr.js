"use client";

// Daily Site Reports (DSR) — submitted in the Supervisor app, shown on the
// panel's site page (components/SiteDsrs.js): a site shows on the DSR
// page once it has received material; the supervisor submits one report a
// day per site, a row for every contractor of the site (labour, remaining
// days, remark, photos). timberstone-api /api/mobile/sites/dsr/* and
// /api/admin/sites/dsr.

import { formatDate } from "./format";
import { ALL_BRANCHES } from "./team";
import { useApiData } from "./useApi";

export const DSR_API = {
  // { items: [site + dsr: { last_report_date, submitted_today }], today, pagination }
  sites: "/api/mobile/sites/dsr/sites",
  // { site, report_date, submitted_today, contractors }
  form: "/api/mobile/sites/dsr/form",
  // multipart: site_id, items (JSON text), images_<row index>
  create: "/api/mobile/sites/dsr/create",
  // { items: [report], pagination }
  list: "/api/mobile/sites/dsr/list",
  // Panel (Sites → View): a site's reports — { items: [report], pagination }.
  panel: "/api/admin/sites/dsr",
};

// Photos per row (the API's DSR_ROW_MAX_IMAGES); row i's go in images_<i>.
export const DSR_ROW_MAX_IMAGES = 5;
export const dsrImageField = (index) => `images_${index}`;

export const dsrHref = (siteId) => `/m/dsr/${siteId}`;

// A contractor assignment as one line: "Ramesh — ABC Bricks (Interior)".
export const contractorLabel = (c) => `${c.contractor_name} — ${c.product_name} (${c.area_label})`;

// A DSR site's state for its card: "Today's DSR submitted" / "Last DSR 28 Nov 2026" / "No DSR yet".
export function dsrStatusLabel(dsr) {
  if (dsr.submitted_today) return "Today's DSR submitted";
  return dsr.last_report_date ? `Last DSR ${formatDate(dsr.last_report_date)}` : "No DSR yet";
}

// The Add DSR form's data for one site — useApiData's { data, error, reload }.
export function useDsrForm(siteId) {
  return useApiData(DSR_API.form, { site_id: siteId }, { branchId: ALL_BRANCHES });
}

// A site's submitted DSRs, newest day first (the latest `limit`).
// enabled = false loads nothing (e.g. no material received yet).
export function useSiteDsrs(siteId, { limit = 30, enabled = true } = {}) {
  return useApiData(enabled ? DSR_API.list : null, { site_id: siteId, page: 1, limit }, { branchId: ALL_BRANCHES });
}
