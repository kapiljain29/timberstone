"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Badge, Box, BranchFilter, DataTable, FilterPanel, LoadError, Pagination, SearchField, StatCard, TabBar } from "@/components/ui";
import { useAddonClose } from "@/components/AddonClose";
import { ADDON_API, ADDON_REQUEST_STATUS, addonItemLabel, addonTone } from "@/lib/addons";
import { formatDateTime } from "@/lib/format";
import { sqft } from "@/lib/materialRequests";
import { useBranchTabs } from "@/lib/team";
import { listTotal, useApiData, useDebouncedValue } from "@/lib/useApi";
import { useListFilters } from "@/lib/useListFilters";

const PAGE_SIZE = 20;
const FILTERS = { branch: "all", request_status: ADDON_REQUEST_STATUS.OPEN, search: "" };
const siteAddonsHref = (siteId) => `/sites/${siteId}?tab=addons`;

// Add-on Work — add-on work the sites' supervisors marked from the
// Supervisor app (POST /api/admin/addons/list, Add-on Work → View; every
// site the user can see): items from the Final Quotation and other
// products, with area and approximate quantity. Sales makes the add-on
// quotation on the site's Add-on Work tab (Quotations → Add — `can_quote`)
// or closes the request here with the reason (Add-on Work → Close —
// `can_close`). Opens on Waiting for quotation; ?status= picks another tab
// (all = every one).
export default function AddonsPage() {
  return (
    <Suspense fallback={<div className="wf-empty">Loading…</div>}>
      <Addons />
    </Suspense>
  );
}

function Addons() {
  const params = useSearchParams();
  const status = params.get("status");
  const filters = useListFilters(FILTERS, status ? { request_status: status === "all" ? "" : status } : undefined);
  const { page, setPage, values } = filters;
  const search = useDebouncedValue(values.search.trim());
  const branchTabs = useBranchTabs();
  const list = useApiData(
    ADDON_API.list,
    { page, limit: PAGE_SIZE, search: search || undefined, request_status: values.request_status || undefined },
    { branchId: branchTabs.branchId(values.branch) }
  );
  const closing = useAddonClose(() => list.reload());
  const items = list.data?.items || [];
  const counts = list.data?.counts;
  const tabs = [
    { value: ADDON_REQUEST_STATUS.OPEN, label: "Waiting for Quotation", tag: counts?.open },
    { value: ADDON_REQUEST_STATUS.QUOTED, label: "Quotation Made", tag: counts?.quoted },
    { value: ADDON_REQUEST_STATUS.CLOSED, label: "Closed", tag: counts?.closed },
    { value: "", label: "All" },
  ];

  return (
    <div>
      <div className="wf-crumb">Site Execution</div>
      <h1 className="wf-h1">Add-on Work</h1>
      <p className="wf-sub">
        Extra work the site supervisors marked on site — items from the Final Quotation or new products. Sales sends the client an add-on quotation;
        once approved it is its own order, with its own payments.
      </p>

      {counts && (
        <div className="wf-cards">
          <StatCard value={counts.open} label="Waiting for a quotation" color="var(--pending-text)" />
          <StatCard value={counts.quoted} label="Quotation made" color="var(--done-text)" />
          <StatCard value={counts.closed} label="Closed" />
        </div>
      )}

      {branchTabs.show && (
        <BranchFilter branches={branchTabs.options} allLabel={branchTabs.allLabel} value={values.branch} onChange={(value) => filters.set("branch", value)} />
      )}

      <TabBar tabs={tabs} value={values.request_status} onChange={(v) => filters.set("request_status", v)} label="Add-on status" />

      <FilterPanel filters={filters}>
        <SearchField id="addon-search" value={values.search} onChange={(v) => filters.set("search", v)} placeholder="Site code or name, customer" />
      </FilterPanel>

      <Box title={`Add-on Work (${listTotal(list)})`}>
        <LoadError error={list.error} onRetry={list.reload} />
        {!list.data && list.loading ? (
          <div className="wf-empty">Loading add-on work…</div>
        ) : (
          !list.error && (
            <DataTable
              busy={list.loading}
              columns={["Site", "Items", "Note", "Marked", "Status", ""]}
              emptyLabel={
                filters.active
                  ? "No add-on work matches these filters."
                  : values.request_status === ADDON_REQUEST_STATUS.OPEN
                    ? "Nothing waiting for a quotation."
                    : "No add-on work yet."
              }
              rows={items.map((r) => [
                <div key="s">
                  <Link href={siteAddonsHref(r.site_id)} className="wf-link-btn">
                    <strong>{`${r.site_code} — ${r.site_name}`}</strong>
                  </Link>
                  {r.customer_name && <div className="wf-sub">{r.customer_name}</div>}
                </div>,
                <div key="i">
                  {r.items.map((i) => (
                    <div key={i.id}>
                      {`${addonItemLabel(i)} — ${sqft(i.quantity)}`}
                      {!i.in_quotation && <div className="wf-sub">Not in the quotation</div>}
                    </div>
                  ))}
                </div>,
                r.note || "—",
                <div key="b">
                  {r.requested_by_name || "—"}
                  <div className="wf-sub">{formatDateTime(r.created_at)}</div>
                </div>,
                <div key="st">
                  <Badge tone={addonTone(r.request_status)}>{r.status_label}</Badge>
                  {r.quotation && <div className="wf-sub">{`${r.quotation.quotation_no} · ${r.quotation.client_status_label}`}</div>}
                  {r.close_reason && <div className="wf-sub">“{r.close_reason}”</div>}
                </div>,
                r.request_status === ADDON_REQUEST_STATUS.OPEN ? (
                  <div key="x">
                    {list.data.can_quote && (
                      <div>
                        <Link href={siteAddonsHref(r.site_id)} className="wf-link-btn">
                          Make Quotation →
                        </Link>
                      </div>
                    )}
                    {list.data.can_close && (
                      <div>
                        <button type="button" className="wf-link-btn" onClick={() => closing.open(r)} disabled={closing.submitting}>
                          Close
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <Link key="x" href={siteAddonsHref(r.site_id)} className="wf-link-btn">
                    Open →
                  </Link>
                ),
              ])}
            />
          )
        )}
        <Pagination pagination={list.data?.pagination} onPage={setPage} disabled={list.loading} />
      </Box>
      {closing.dialogs}
    </div>
  );
}
