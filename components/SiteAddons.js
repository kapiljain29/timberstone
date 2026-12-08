"use client";

// Add-on work the site's supervisors marked from the Supervisor app, on the
// site page's Add-on Work tab (POST /api/admin/addons/for-site, Add-on Work
// → View). Each request: its items (Final Quotation lines — "In quotation"
// — or other products — "New"), area, approximate quantity, remark, the
// supervisor's note and status. While open, Sales makes the add-on
// quotation from it (Quotations → Add — the quotation card, pre-filled
// from the items at each product's price now) or closes it with the reason
// (Add-on Work → Close, useAddonClose()). Once quoted, the quotation card
// (revisions, PDF, the client's answer); once the client approves it, a
// link to its own order (payments, order parts, challans). The page loads
// the list (it also counts the open ones for its tab) and passes it in.

import Link from "next/link";
import { Badge, Box, DataTable, Detail, DetailGroup, LoadError } from "@/components/ui";
import { useAddonClose } from "@/components/AddonClose";
import LeadQuotation from "@/components/LeadQuotation";
import { ADDON_API, ADDON_REQUEST_STATUS, addonTone, addonsChanged } from "@/lib/addons";
import { formatDateTime } from "@/lib/format";
import { sqft } from "@/lib/materialRequests";
import { orderHref } from "@/lib/orders";
import { CLIENT_STATUS } from "@/lib/quotation";
import { useCan } from "@/lib/roles";
import { ALL_BRANCHES } from "@/lib/team";
import { useApiData } from "@/lib/useApi";

/**
 * The site's add-on requests (POST /api/admin/addons/for-site) —
 * useApiData's result, for SiteAddons and its tab's count. Skipped without
 * Add-on Work → View.
 */
export function useSiteAddons(siteId) {
  const can = useCan();
  return useApiData(siteId && can("addons.view") ? ADDON_API.site : null, { site_id: siteId }, { branchId: ALL_BRANCHES });
}

/**
 * list — useSiteAddons(siteId); site — /sites/details (the lead and branch
 * for the quotation); onChanged() — after a quotation was made / answered
 * (e.g. reload the site's orders).
 */
export default function SiteAddons({ list, site, onChanged }) {
  const can = useCan();
  const closing = useAddonClose(() => list.reload());
  const d = list.data;
  if (list.error) return <LoadError error={list.error} onRetry={list.reload} />;
  if (!d) return <div className="wf-empty">Loading add-on work…</div>;
  const open = d.requests.filter((r) => r.request_status === ADDON_REQUEST_STATUS.OPEN).length;
  // What the quotation needs from the lead (QuotationForm: party name, place).
  const lead = { id: site.lead_id, full_name: site.lead?.full_name, company_name: site.lead?.company_name, branch_name: site.branch_name };

  return (
    <>
      <Box title="Add-on Work" right={open > 0 ? <Badge tone="pending">{`${open} waiting for a quotation`}</Badge> : null}>
        {d.requests.length === 0 && (
          <div className="wf-empty">No add-on work yet. The site&rsquo;s supervisors mark it from the Supervisor app once the client approves the Final Quotation.</div>
        )}
        {d.requests.map((r) => (
          <div key={r.id} className="wf-subform">
            <DetailGroup>
              <Detail label="Marked">{`${formatDateTime(r.created_at)}${r.requested_by_name ? ` by ${r.requested_by_name}` : ""}`}</Detail>
              <Detail label="Status">
                <Badge tone={addonTone(r.request_status)}>{r.status_label}</Badge>
              </Detail>
              {r.quotation && (
                <Detail label="Add-on Quotation">{`${r.quotation.quotation_no} · ${r.quotation.client_status_label}`}</Detail>
              )}
              {r.note && (
                <Detail label="Supervisor's Note" wide>
                  {r.note}
                </Detail>
              )}
              {r.closed_at && (
                <Detail label="Closed" wide>
                  {`${formatDateTime(r.closed_at)}${r.closed_by_name ? ` by ${r.closed_by_name}` : ""}${r.close_reason ? ` — ${r.close_reason}` : ""}`}
                </Detail>
              )}
            </DetailGroup>
            <AddonItems items={r.items} />
            {r.request_status === ADDON_REQUEST_STATUS.OPEN && d.can_close && (
              <div className="wf-actions-end">
                <button type="button" className="wf-btn" onClick={() => closing.open(r)} disabled={closing.submitting}>
                  Close Without Quotation
                </button>
              </div>
            )}
            {r.quotation?.client_status === CLIENT_STATUS.APPROVED && can("orders.view") && (
              <div className="wf-actions-end">
                <Link href={orderHref(site.lead_id, r.quotation.id)} className="wf-btn primary">
                  Open Add-on Order →
                </Link>
              </div>
            )}
          </div>
        ))}
        {closing.dialogs}
      </Box>

      {/* The quotation card of each request that has (or can get) one. */}
      {d.requests
        .filter((r) => r.request_status !== ADDON_REQUEST_STATUS.CLOSED && (r.quotation || d.can_quote))
        .map((r) => (
          <LeadQuotation
            key={`q-${r.id}`}
            lead={lead}
            type="addon"
            addonRequest={r}
            onSaved={() => {
              list.reload();
              addonsChanged();
              onChanged?.();
            }}
          />
        ))}
    </>
  );
}

/**
 * The lead page's add-on work: SiteAddons loading its own list, shown only
 * once the site has a request. site — { id, lead_id, lead, branch_name }.
 */
export function LeadAddons({ site, onChanged }) {
  const list = useSiteAddons(site.id);
  if (!list.data?.requests.length) return null;
  return <SiteAddons list={list} site={site} onChanged={onChanged} />;
}

// A request's items: product (In quotation / New), area, colour, quantity, remark.
export function AddonItems({ items }) {
  return (
    <DataTable
      columns={["Product", "Area", "Colour / Pattern", "Approx. Qty", "Remark"]}
      align={[null, null, null, "right", null]}
      rows={items.map((i) => [
        <div key="p">
          <strong>{i.product_name}</strong>{" "}
          <Badge tone={i.in_quotation ? "idle" : "current"}>{i.in_quotation ? "In quotation" : "New"}</Badge>
        </div>,
        i.area_label,
        i.colour_pattern || "—",
        sqft(i.quantity),
        i.remark || "—",
      ])}
    />
  );
}
