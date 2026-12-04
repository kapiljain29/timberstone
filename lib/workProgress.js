"use client";

// Work progress — 50% work completed: a site's supervisor reports it from
// the Supervisor app (note + photos, confirmed), the site's Operation Head
// approves or rejects it on the panel's site page; while it waits, every
// user sees it on the site as pending approval. Approved → the progress
// payment is due. timberstone-api services/site.service.js
// (workProgressResponse / workProgressState).

export { materialRequestTone as workProgressTone } from "./materialRequests";

export const WORK_PROGRESS_API = {
  // Supervisor app (multipart: site_id, milestone, remark, photos).
  create: "/api/mobile/sites/work-progress/create",
  // Panel: a site's reports ({ can_decide, reports }) / approve or reject.
  list: "/api/admin/sites/work-progress",
  decide: "/api/admin/sites/work-progress/decide",
};

// site_work_progress.request_status (labels come with each report).
export const WORK_PROGRESS_STATUS = { PENDING: "pending", APPROVED: "approved", REJECTED: "rejected" };
export const WORK_PROGRESS_DECISION = { APPROVE: "approve", REJECT: "reject" };

// The photos' multipart field and how many may be sent (the API's limit).
export const WORK_PROGRESS_PHOTO_FIELD = "photos";
export const WORK_PROGRESS_MAX_PHOTOS = 10;

export const workProgressHref = (siteId) => `/m/sites/${siteId}/progress`;
