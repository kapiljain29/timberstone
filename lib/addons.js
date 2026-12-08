"use client";

// Add-on work for a site: during execution a site's supervisor marks that
// the site needs add-on work from the Supervisor app — lines of the
// approved Final Quotation and / or other products (Products master), each
// with its area, approximate quantity and a remark. Sales, the order team
// and the site's Operation Head see it on the panel (Add-on Work → View);
// Sales makes an add-on quotation from it (Quotations → Add) or closes it
// with the reason (Add-on Work → Close). An approved add-on quotation is
// its own order (lib/orders.js orderBody / orderHref).
// timberstone-api services/addonRequest.service.js.

import { useEffect } from "react";
import { POLL_MS } from "./notifications";
import { ALL_BRANCHES } from "./team";
import { useApiData } from "./useApi";

export const ADDON_API = {
  // Supervisor app: { can_request, blocked_reason, areas, lines, requests },
  // the product search for items not on the quotation, a new request.
  app: "/api/mobile/sites/addons",
  products: "/api/mobile/sites/addons/products",
  create: "/api/mobile/sites/addons/create",
  // Panel: the Add-on Work screen (every site — counts), one site's
  // requests ({ can_quote, can_close, requests }), close with the reason.
  list: "/api/admin/addons/list",
  site: "/api/admin/addons/for-site",
  close: "/api/admin/addons/close",
};

// addon_requests.request_status (labels come with each request).
export const ADDON_REQUEST_STATUS = { OPEN: "open", QUOTED: "quoted", CLOSED: "closed" };

export function addonTone(status) {
  return status === ADDON_REQUEST_STATUS.QUOTED ? "done" : status === ADDON_REQUEST_STATUS.CLOSED ? "idle" : "pending";
}

// "SPA Texture · Interior · Grey" — an item's product, area and colour.
export const addonItemLabel = (i) => [i.product_name, i.area_label, i.colour_pattern].filter(Boolean).join(" · ");

const CHANGED = "wf-addons-change";

// Call after making a quotation / closing a request, so the sidebar badge updates at once.
export function addonsChanged() {
  window.dispatchEvent(new Event(CHANGED));
}

/**
 * How many add-on requests wait for a quotation (open) on the sites the
 * signed-in user can see — the sidebar badge. Reloads every minute and
 * after addonsChanged(). enabled = false (no API session / no Add-on Work
 * → View) skips it.
 */
export function useOpenAddons(enabled) {
  const list = useApiData(enabled ? ADDON_API.list : null, { request_status: ADDON_REQUEST_STATUS.OPEN, page: 1, limit: 1 }, { branchId: ALL_BRANCHES });
  const { reload } = list;
  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setInterval(reload, POLL_MS);
    window.addEventListener(CHANGED, reload);
    return () => {
      clearInterval(timer);
      window.removeEventListener(CHANGED, reload);
    };
  }, [enabled, reload]);
  return enabled ? list.data?.counts?.open || 0 : 0;
}
