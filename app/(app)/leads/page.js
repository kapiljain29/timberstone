"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Badge, Box, BranchFilter, DataTable, FilterPanel, LoadError, Pagination, SearchField, leadStatusTone } from "@/components/ui";
import DateRangeField from "@/components/DateRangeField";
import LeadAssignForm from "@/components/LeadAssignForm";
import { formatDate } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { useCan } from "@/lib/roles";
import { LEAD_API, optionLabel, useBranchTabs, useLeadMaster } from "@/lib/team";
import { saveBase64File } from "@/lib/download";
import { listTotal, useApiData, useDebouncedValue, useSubmit } from "@/lib/useApi";
import { useListFilters } from "@/lib/useListFilters";

const PAGE_SIZE = 20;
// assigned: "any" | "unassigned" (a lead manager's queue) | a team member id.
const FILTERS = {
  branch: "all",
  search: "",
  status: "",
  lead_source_id: "",
  assigned: "any",
  project_type: "",
  budget: "",
  planning_to_start: "",
  work_type: "",
  from_date: "",
  to_date: "",
};

// ?branch=<id> preselects the branch tab; ?assigned=unassigned opens the
// unassigned queue; ?status= / ?source= preselect the lead status / source
// filters (dashboard links).
export default function LeadsPage() {
  return (
    <Suspense fallback={<div className="wf-empty">Loading…</div>}>
      <Leads />
    </Suspense>
  );
}

function Leads() {
  const params = useSearchParams();
  const filters = useListFilters(FILTERS, {
    ...(params.get("branch") && { branch: params.get("branch") }),
    ...(params.get("assigned") && { assigned: params.get("assigned") }),
    ...(params.get("status") && { status: params.get("status") }),
    ...(params.get("source") && { lead_source_id: params.get("source") }),
  });
  const { page, setPage, values } = filters;
  const search = useDebouncedValue(values.search.trim());
  const budget = useDebouncedValue(values.budget.trim());
  const can = useCan();
  const canAssign = can("leads.assign");
  // Who leads are assigned to is lead activity (Leads → View Activity).
  const activity = can("leads.activity");

  const branchTabs = useBranchTabs();
  const branchId = branchTabs.branchId(values.branch);
  const { master, error: masterError, reload: reloadMaster } = useLeadMaster(branchId);
  // The filters on screen — the list shows one page of them, the Excel
  // export every lead that matches (the server pages nothing out).
  const query = {
    search: search || undefined,
    status: values.status || undefined,
    lead_source_id: values.lead_source_id || undefined,
    unassigned: values.assigned === "unassigned" || undefined,
    assigned_to: ["any", "unassigned"].includes(values.assigned) ? undefined : values.assigned,
    project_type: values.project_type || undefined,
    budget: budget || undefined,
    planning_to_start: values.planning_to_start || undefined,
    work_type: values.work_type || undefined,
    from_date: values.from_date || undefined,
    to_date: values.to_date || undefined,
  };
  const list = useApiData(LEAD_API.list, { page, limit: PAGE_SIZE, ...query }, { branchId });
  const exporter = useSubmit({ fieldErrorsInToast: true });

  async function exportLeads() {
    const file = await exporter.post(LEAD_API.export, query, { branchId });
    if (file) saveBase64File(file);
  }

  const items = list.data?.items || [];
  // Ticked rows for "Assign to…" — only those still on the current page.
  const [ticked, setTicked] = useState([]);
  const selected = ticked.filter((id) => items.some((l) => l.id === id));
  const allTicked = items.length > 0 && selected.length === items.length;

  function toggle(id) {
    setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  }

  const addHref = branchId === values.branch ? `/leads/new?branch=${encodeURIComponent(branchId)}` : "/leads/new";

  return (
    <div>
      <div className="wf-crumb">Pre-Sales</div>
      <div className="wf-queue-head">
        <div>
          <h1 className="wf-h1">Leads</h1>
          <p className="wf-sub">
            Steps 1–3: Lead Creation, Initial Contact &amp; Rough Estimate, Measurement Booking &amp; Advance Payment.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
          <button type="button" className="wf-btn" onClick={exportLeads} disabled={exporter.submitting}>
            {exporter.submitting ? "Exporting…" : "Export to Excel"}
          </button>
          {can("leads.add") && (
            <Link href={addHref} className="wf-btn primary">
              + New Lead
            </Link>
          )}
        </div>
      </div>

      <LoadError error={masterError} onRetry={reloadMaster} />

      {branchTabs.show && (
        <BranchFilter
          branches={branchTabs.options}
          allLabel={branchTabs.allLabel}
          value={values.branch}
          onChange={(value) => filters.set("branch", value)}
        />
      )}

      <FilterPanel filters={filters}>
        <SearchField
          id="lead-search"
          value={values.search}
          onChange={(v) => filters.set("search", v)}
          placeholder="Name, mobile, email or company"
        />
        <FilterSelect id="lead-filter-status" label="Status" value={values.status} onChange={(v) => filters.set("status", v)} allLabel="Any Status">
          {(master?.lead_statuses || []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          id="lead-filter-source"
          label="Lead Source"
          value={values.lead_source_id}
          onChange={(v) => filters.set("lead_source_id", v)}
          allLabel="All Sources"
        >
          {(master?.lead_sources || []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.lead_source_name}
            </option>
          ))}
        </FilterSelect>
        {activity && (
          <div className="wf-field">
            <label htmlFor="lead-filter-assigned">Assigned To</label>
            <select
              id="lead-filter-assigned"
              className="wf-select"
              value={values.assigned}
              onChange={(e) => filters.set("assigned", e.target.value)}
            >
              <option value="any">Anyone</option>
              {canAssign && <option value="unassigned">Unassigned</option>}
              {(master?.assignees || []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <SearchField
          id="lead-filter-budget"
          label="Budget"
          value={values.budget}
          onChange={(v) => filters.set("budget", v)}
          placeholder="Contains, e.g. 10 lakhs"
        />
        {[
          ["project_type", "Project Type", master?.project_types],
          ["work_type", "Type of Property", master?.work_types],
          ["planning_to_start", "Planning to Start", master?.planning_to_start],
        ].map(([key, label, options]) => (
          <FilterSelect key={key} id={`lead-filter-${key}`} label={label} value={values[key]} onChange={(v) => filters.set(key, v)} allLabel="Any">
            {(options || []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </FilterSelect>
        ))}
        <DateRangeField
          id="lead-filter-created"
          label="Created Date"
          from={values.from_date}
          to={values.to_date}
          onChange={(from, to) => {
            filters.set("from_date", from);
            filters.set("to_date", to);
          }}
        />
      </FilterPanel>

      {canAssign && selected.length > 0 && (
        <LeadAssignForm
          leadIds={selected}
          branchId={branchId}
          master={master}
          onCancel={() => setTicked([])}
          onAssigned={() => {
            setTicked([]);
            list.reload();
          }}
        />
      )}

      <Box title={`${values.assigned === "unassigned" ? "Unassigned Leads" : "Leads"} (${listTotal(list)})`}>
        <LoadError error={list.error} onRetry={list.reload} />
        {!list.data && list.loading ? (
          <div className="wf-empty">Loading leads…</div>
        ) : (
          !list.error && (
            <DataTable
              busy={list.loading}
              columns={[
                ...(canAssign
                  ? [
                      <input
                        key="all"
                        type="checkbox"
                        aria-label="Select all leads on this page"
                        checked={allTicked}
                        onChange={() => setTicked(allTicked ? [] : items.map((l) => l.id))}
                      />,
                    ]
                  : []),
                "Lead",
                "Mobile",
                "Branch",
                "Source",
                "Budget",
                ...(activity ? ["Assigned To"] : []),
                "Status",
                "Created",
                "",
              ]}
              emptyLabel="No leads match these filters."
              rows={items.map((l) => [
                ...(canAssign
                  ? [
                      <input
                        key="c"
                        type="checkbox"
                        aria-label={`Select ${l.full_name}`}
                        checked={selected.includes(l.id)}
                        onChange={() => toggle(l.id)}
                      />,
                    ]
                  : []),
                <div key="n">
                  <strong>{l.full_name}</strong>
                  {l.company_name && <div className="wf-sub">{l.company_name}</div>}
                </div>,
                formatPhone(l.country_code, l.mobile_number),
                l.branch_name || "—",
                [l.lead_source_name, l.lead_sub_source_name].filter(Boolean).join(" / ") || "—",
                optionLabel(master?.budgets, l.budget),
                // Latest assignee only (assignees come oldest first; assigning is additive).
                ...(activity ? [l.assignees.at(-1)?.name || <Badge key="u">Unassigned</Badge>] : []),
                l.status_name ? (
                  <Badge key="s" tone={leadStatusTone(l.status_name)}>
                    {l.status_name}
                  </Badge>
                ) : (
                  "—"
                ),
                formatDate(l.created_at),
                <Link key="o" href={`/leads/${l.id}`} className="wf-link-btn">
                  Open →
                </Link>,
              ])}
            />
          )
        )}
        <Pagination pagination={list.data?.pagination} onPage={setPage} disabled={list.loading} />
      </Box>
    </div>
  );
}

// Labelled select for the filter panel; "" = no filter (allLabel).
function FilterSelect({ id, label, value, onChange, allLabel, children }) {
  return (
    <div className="wf-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="wf-select" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{allLabel}</option>
        {children}
      </select>
    </div>
  );
}
