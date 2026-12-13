"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Badge, Box, Detail, DetailGroup, FieldError, FutureDateTimeField, LoadError, leadStatusTone } from "@/components/ui";
import { useConfirm } from "@/components/ConfirmDialog";
import LeadAssignForm from "@/components/LeadAssignForm";
import LeadAssignees from "@/components/LeadAssignees";
import LeadDesign from "@/components/LeadDesign";
import LeadBooking from "@/components/LeadBooking";
import LeadSite from "@/components/LeadSite";
import LeadQuotation from "@/components/LeadQuotation";
import SiteMeasurements from "@/components/SiteMeasurements";
import FinalQuotationStep from "@/components/FinalQuotationStep";
import OrderPayments from "@/components/OrderPayments";
import OrderChallans from "@/components/OrderChallans";
import { LeadAddons } from "@/components/SiteAddons";
import TokenFields, { EMPTY_TOKEN, tokenBody } from "@/components/TokenFields";
import { dateTimeLocalToIso, formatAmount, formatDate, formatDateTime } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { useCan } from "@/lib/roles";
import {
  ALL_BRANCHES,
  CALL_QUEUE_API,
  LEAD_API,
  LEAD_ASSIGNMENT_ACTION,
  callStatusLabel,
  callStatusTone,
  optionLabel,
  useCallQueueMaster,
  useLeadMaster,
} from "@/lib/team";
import { useApiData, useSubmit } from "@/lib/useApi";

// Lead detail. Every call goes across all the user's branches
// (ALL_BRANCHES), so a lead opens whatever branch tab the list was on.
export default function LeadDetailPage() {
  const { id } = useParams();
  const can = useCan();
  const lead = useApiData(LEAD_API.details, { id }, { branchId: ALL_BRANCHES });
  // Bumped when the Final Quotation changes (e.g. approved) — reloads Order & Payments.
  const [orderRefresh, setOrderRefresh] = useState(0);
  // Bumped after a payment / the order is created — reloads Delivery Challans.
  const [challanRefresh, setChallanRefresh] = useState(0);
  // The lead's activity — who it is assigned to, its histories and token &
  // booking — needs Leads → View Activity; without it (e.g. Marketing) the
  // page shows only the lead's details, and none of these are loaded.
  const activity = can("leads.activity");
  const statusHistory = useApiData(activity ? LEAD_API.statusHistory : null, { lead_id: id }, { branchId: ALL_BRANCHES });
  const assignmentHistory = useApiData(activity ? LEAD_API.assignmentHistory : null, { lead_id: id }, { branchId: ALL_BRANCHES });
  const callHistory = useApiData(activity ? CALL_QUEUE_API.history : null, { lead_id: id }, { branchId: ALL_BRANCHES });
  // Token payments and the request to book without the full token.
  const booking = useApiData(activity ? LEAD_API.booking : null, { lead_id: id }, { branchId: ALL_BRANCHES });
  // Call status labels for the call history.
  const { master: callMaster } = useCallQueueMaster(ALL_BRANCHES);
  // Option labels, statuses and who the user may assign — for the lead's branch.
  const { master } = useLeadMaster(lead.data ? lead.data.branch_id || ALL_BRANCHES : null);

  if (!lead.data) {
    if (lead.error?.status === 404) {
      return (
        <div className="wf-noaccess">
          <div className="wf-noaccess-icon">🔒</div>
          <h1 className="wf-h1" style={{ justifyContent: "center" }}>
            Lead not found
          </h1>
          <p className="wf-sub">It doesn&apos;t exist, or it isn&apos;t in your branches or your list of leads.</p>
          <Link href="/leads" className="wf-btn primary">
            Back to leads
          </Link>
        </div>
      );
    }
    return lead.error ? <LoadError error={lead.error} onRetry={lead.reload} /> : <div className="wf-empty">Loading lead…</div>;
  }

  const l = lead.data;
  const answers = l.user_answers && typeof l.user_answers === "object" ? Object.entries(l.user_answers) : [];
  // Option label for a stored value; null when not set (shows "Not provided").
  const option = (options, value) => (value ? optionLabel(options, value) : null);
  const phone = formatPhone(l.country_code, l.mobile_number);

  return (
    <div>
      <div className="wf-crumb">
        Pre-Sales / <Link href="/leads">Leads</Link>
      </div>
      <div className="wf-queue-head">
        <div>
          <h1 className="wf-h1">
            {l.full_name} {l.status_name && <Badge tone={leadStatusTone(l.status_name)}>{l.status_name}</Badge>}
          </h1>
          <p className="wf-sub">
            {[
              l.company_name,
              `Branch: ${l.branch_name || "None"}`,
              l.next_follow_up_at && `Next follow-up ${formatDateTime(l.next_follow_up_at)}`,
              `Created ${formatDate(l.created_at)}${l.created_by_name ? ` by ${l.created_by_name}` : ""}`,
              `Updated ${formatDateTime(l.updated_at)}${l.updated_by_name ? ` by ${l.updated_by_name}` : ""}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {can("leads.edit") && (
          <Link href={`/leads/edit/${l.id}`} className="wf-btn primary" style={{ marginBottom: 18 }}>
            Edit Lead
          </Link>
        )}
      </div>

      <Box title="Step 1 — Lead Details">
        <DetailGroup title="Contact">
          <Detail label="Mobile">{l.mobile_number && <a href={`tel:${l.country_code}${l.mobile_number}`}>{phone}</a>}</Detail>
          <Detail label="Email">{l.email && <a href={`mailto:${l.email}`}>{l.email}</a>}</Detail>
          <Detail label="Company / Household">{l.company_name}</Detail>
        </DetailGroup>
        <DetailGroup title="Source">
          <Detail label="Lead Source">{l.lead_source_name}</Detail>
          <Detail label="Sub-Source">{l.lead_sub_source_name}</Detail>
          <Detail label="Architect">
            {l.architect_name && (l.architect_firm_name ? `${l.architect_name} — ${l.architect_firm_name}` : l.architect_name)}
          </Detail>
        </DetailGroup>
        <DetailGroup title="Requirement">
          <Detail label="Project Type">{option(master?.project_types, l.project_type)}</Detail>
          <Detail label="Type of Property">{option(master?.work_types, l.work_type)}</Detail>
          <Detail label="Estimated Area">{option(master?.estimated_areas, l.estimated_area)}</Detail>
          <Detail label="Budget">{option(master?.budgets, l.budget)}</Detail>
          {l.tentative_area !== null && (
            <Detail label="Tentative Area">{`${Number(l.tentative_area).toLocaleString("en-IN")} sq.ft`}</Detail>
          )}
          {l.tentative_quotation_amount !== null && (
            <Detail label="Tentative Quotation">{formatAmount(l.tentative_quotation_amount)}</Detail>
          )}
          <Detail label="Planning to Start">{option(master?.planning_to_start, l.planning_to_start)}</Detail>
          <Detail label="Requirement in Cladding">
            {l.requirement_in_cladding_categories.length > 0 && (
              <span className="wf-detail-tags">
                {l.requirement_in_cladding_categories.map((c) => (
                  <Badge key={c.id} tone="idle">
                    {c.category_name}
                  </Badge>
                ))}
              </span>
            )}
          </Detail>
        </DetailGroup>
      </Box>

      {l.lead_gen_id && (
        <Box title="Meta Lead Ad">
          <DetailGroup title="Campaign">
            <Detail label="Campaign">{l.campaign_name}</Detail>
            <Detail label="Form ID">{l.form_id}</Detail>
            <Detail label="Meta Lead ID">{l.lead_gen_id}</Detail>
          </DetailGroup>
          {answers.length > 0 && (
            <DetailGroup title="Answers on the Lead Form">
              {answers.map(([question, answer]) => (
                <Detail key={question} label={question.replace(/_/g, " ")}>
                  {Array.isArray(answer) ? answer.join(", ") : answer == null ? null : String(answer)}
                </Detail>
              ))}
            </DetailGroup>
          )}
        </Box>
      )}

      {can("designs.view") && <LeadDesign lead={l} />}

      {can("leads.edit") && (
        <StatusForm
          lead={l}
          master={master}
          tokenPaid={booking.data?.token_paid || 0}
          onChanged={(updated) => {
            lead.patch(() => updated);
            statusHistory.reload();
            booking.reload();
          }}
        />
      )}

      <LeadQuotation lead={l} onSaved={lead.reload} />

      {activity && <LeadBooking booking={booking} />}

      <LeadSite lead={l} onMoved={lead.reload} />

      {/* Once moved to Site: the supervisor's measurement, and the Final Quotation made from it. */}
      {l.site && can("sites.view") && <SiteMeasurements siteId={l.site.id} />}
      {l.site && (
        <FinalQuotationStep
          lead={l}
          onSaved={() => {
            lead.reload();
            setOrderRefresh((n) => n + 1);
          }}
        />
      )}
      {/* After the client approves the Final Quotation: payments and the order. */}
      {l.site && <OrderPayments leadId={l.id} refreshKey={orderRefresh} onChanged={() => setChallanRefresh((n) => n + 1)} />}
      {/* Once the order exists: dispatching it in parts, and each delivery. */}
      {l.site && <OrderChallans leadId={l.id} refreshKey={challanRefresh} onChanged={() => setOrderRefresh((n) => n + 1)} />}
      {/* Add-on work the site's supervisors marked: its add-on quotations (each its own order). */}
      {l.site && (
        <LeadAddons
          site={{ id: l.site.id, lead_id: l.id, lead: l, branch_name: l.branch_name }}
          onChanged={() => {
            setOrderRefresh((n) => n + 1);
            setChallanRefresh((n) => n + 1);
          }}
        />
      )}

      {activity && (
        <Box title="Status History">
          <History
            history={statusHistory}
            emptyLabel="No status changes yet."
            render={(h) => (
              <>
                <span>
                  <strong>{formatDateTime(h.changed_at)}</strong> · {h.from_status_name || "—"} → {h.to_status_name}
                  {h.changed_by_name ? ` · by ${h.changed_by_name}` : ""}
                  {h.next_follow_up_at ? ` · next follow-up ${formatDateTime(h.next_follow_up_at)}` : ""}
                  {h.remark ? ` · “${h.remark}”` : ""}
                </span>
                <Badge tone={leadStatusTone(h.to_status_name)}>{h.to_status_name}</Badge>
              </>
            )}
          />
        </Box>
      )}

      {can("leads.assign") && (
        <LeadAssignForm
          title="Assign to Another Team Member"
          leadIds={[l.id]}
          branchId={ALL_BRANCHES}
          master={master}
          exclude={(l.assignees || []).map((a) => a.id)}
          onAssigned={() => {
            lead.reload();
            assignmentHistory.reload();
          }}
        />
      )}

      {activity && (
        <>
          <Box title={`Assigned To (${l.assignees.length})`}>
            <LeadAssignees
              leadId={l.id}
              assignees={l.assignees}
              emptyLabel="Nobody yet — this lead is in its branch lead manager's queue."
              onRemoved={() => {
                lead.reload();
                assignmentHistory.reload();
              }}
            />
            <History
              history={assignmentHistory}
              emptyLabel="No assignments yet."
              render={(h) => (
                <span>
                  <strong>{formatDateTime(h.assigned_at)}</strong> · {h.user_name}
                  {h.action === LEAD_ASSIGNMENT_ACTION.removed
                    ? ` · removed${h.assigned_by_name ? ` by ${h.assigned_by_name}` : ""}`
                    : h.assigned_by_name
                      ? ` · assigned by ${h.assigned_by_name}`
                      : ""}
                  {h.remark ? ` · “${h.remark}”` : ""}
                </span>
              )}
            />
          </Box>

          <Box title={`Call History${callHistory.data ? ` (${callHistory.data.length})` : ""}`}>
            <History
              history={callHistory}
              emptyLabel="No calls logged yet. Calls are logged by the sales team from their Call Queue."
              render={(c) => (
                <>
                  <span>
                    <strong>{formatDateTime(c.called_at)}</strong>
                    {c.called_by_name ? ` · ${c.called_by_name}` : ""}
                    {c.next_callback_at ? ` · callback ${formatDateTime(c.next_callback_at)}` : ""}
                    {c.lead_status_name ? ` · status → ${c.lead_status_name}` : ""}
                    {c.remark ? ` · “${c.remark}”` : ""}
                  </span>
                  <Badge tone={callStatusTone(callMaster, c.call_status)}>{callStatusLabel(callMaster, c.call_status)}</Badge>
                </>
              )}
            />
          </Box>
        </>
      )}
    </div>
  );
}

// A history list (useApiData of /status-history, /assignment-history or
// /call-queue/history).
function History({ history, emptyLabel, render }) {
  if (history.error) return <LoadError error={history.error} onRetry={history.reload} />;
  if (!history.data) return <div className="wf-empty">Loading history…</div>;
  if (!history.data.length) return <div className="wf-empty">{emptyLabel}</div>;
  return (
    <ul className="wf-list">
      {history.data.map((h) => (
        <li key={h.id}>{render(h)}</li>
      ))}
    </ul>
  );
}

// Change the lead's status (POST /leads/update-status — writes a history
// row with the remark). Confirmed first: it is recorded and can't be undone.
// A status that needs a follow-up (needs_follow_up) also asks for the next
// follow-up date: the lead comes back to its callers' Call Queue then. The
// lead's current status is offered too when it needs one (reschedule).
function StatusForm({ lead, master, tokenPaid, onChanged }) {
  const [status, setStatus] = useState("");
  const [followUpAt, setFollowUpAt] = useState("");
  const [remark, setRemark] = useState("");
  const [token, setToken] = useState(EMPTY_TOKEN);
  const save = useSubmit();
  const [confirm, confirmDialog] = useConfirm();
  const statuses = (master?.lead_statuses || []).filter((s) => s.id !== lead.status || s.needs_follow_up);
  const next = statuses.find((s) => s.id === status);
  const reschedule = next?.id === lead.status;

  // Choosing a booking status (needs_token) pre-fills the tentative area and
  // quotation amount from the lead's tentative quotation — still editable.
  function chooseStatus(value) {
    setStatus(value);
    const quote = lead.tentative_quotation;
    if (quote && statuses.find((s) => s.id === value)?.needs_token) {
      setToken((t) => ({
        ...t,
        area: t.area || String(quote.total_area),
        quotation: t.quotation || String(quote.grand_total),
      }));
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    // A needs_token status (Booked) without the token: an approval request
    // instead — the status stays until Management approves.
    const askApproval = next?.needs_token && token.bypass;
    if (
      next &&
      !reschedule &&
      !(await confirm(
        askApproval
          ? {
              title: `Ask Management to approve booking ${lead.full_name}?`,
              message: `The lead stays ${lead.status_name || "as it is"} until Management approves; then it becomes ${next.name}. Any token entered is recorded now.`,
              confirmLabel: "Send for Approval",
              tone: "primary",
            }
          : {
              title: `Mark ${lead.full_name} as ${next.name}?`,
              message: `The lead's status changes from ${lead.status_name || "none"} to ${next.name}. The change is kept in the status history.`,
              confirmLabel: `Mark as ${next.name}`,
              tone: "primary",
            }
      ))
    ) {
      return;
    }
    const updated = await save.post(
      LEAD_API.updateStatus,
      {
        id: lead.id,
        status,
        next_follow_up_at: next?.needs_follow_up ? dateTimeLocalToIso(followUpAt) : null,
        remark: remark.trim() || null,
        ...(next?.needs_token ? tokenBody(token) : {}),
      },
      { branchId: ALL_BRANCHES }
    );
    if (updated) {
      setStatus("");
      setFollowUpAt("");
      setRemark("");
      setToken(EMPTY_TOKEN);
      onChanged(updated);
    }
  }

  return (
    <form onSubmit={handleSave} noValidate>
      <Box title="Change Status">
        <div className="wf-grid wf-grid-2">
          <div className="wf-field">
            <label htmlFor="lead-new-status">New Status</label>
            <select
              id="lead-new-status"
              required
              className="wf-select"
              value={status}
              onChange={(e) => chooseStatus(e.target.value)}
              disabled={save.submitting || !master}
            >
              <option value="">{master ? "Select status" : "Loading…"}</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id === lead.status ? `${s.name} (reschedule follow-up)` : s.name}
                </option>
              ))}
            </select>
            <FieldError>{save.fieldErrors.status}</FieldError>
          </div>
          {next?.needs_follow_up && (
            <FutureDateTimeField
              id="lead-next-follow-up"
              label="Next Follow-up"
              required
              value={followUpAt}
              onChange={setFollowUpAt}
              disabled={save.submitting}
              error={save.fieldErrors.next_follow_up_at}
            />
          )}
          <div className="wf-field">
            <label htmlFor="lead-status-remark">Remark</label>
            <input
              id="lead-status-remark"
              className="wf-input"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="e.g. Customer asked to call next week"
              maxLength={1000}
              disabled={save.submitting}
            />
            <FieldError>{save.fieldErrors.remark}</FieldError>
          </div>
        </div>
        {next?.needs_token && (
          <TokenFields
            idPrefix="lead"
            master={master}
            value={token}
            onChange={setToken}
            errors={save.fieldErrors}
            disabled={save.submitting}
            tokenPaid={tokenPaid}
          />
        )}
        <div className="wf-actions-end">
          <button type="submit" className="wf-btn primary" disabled={save.submitting}>
            {save.submitting
              ? "Saving…"
              : reschedule
                ? "Reschedule Follow-up"
                : next?.needs_token && token.bypass
                  ? "Send for Approval"
                  : "Change Status"}
          </button>
        </div>
      </Box>
      {confirmDialog}
    </form>
  );
}
