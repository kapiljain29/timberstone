"use client";

// The lead page's quotation card, for its Tentative Quotation (POST
// /quotations/tentative — any lead, any status) or its Final Quotation
// (/quotations/final — made from the site's measurement, so it can be
// created only once the lead's site has one; it starts from the tentative
// quotation's lines). Shows the current version (ref no., date, area,
// grand total, PDF), Update (Quotations → Edit — saved as a new revision
// with its reason and PDF) and the full history, every revision with its
// own PDF. Without one yet: Create (Quotations → Add). A version with a
// discount above the limit, or a Final Quotation needing Accounts, shows
// its approvals (components/QuotationApprovals.js) — the client's answer
// waits for them. A version can be saved as a draft (Edit Draft changes it
// in place; marked Draft) — once saved, Send to Client
// (components/QuotationSendToClient.js) and then the client's answer.
// An add-on quotation (type "addon") belongs to an add-on request marked on
// site (components/SiteAddons.js): read with /quotations/addon by the
// request's id, created from the request's items (each product's price
// now) while the request is open.

import { useState } from "react";
import { Alert, Badge, Box, DataTable, Detail, DetailGroup, LoadError } from "@/components/ui";
import QuotationForm from "@/components/QuotationForm";
import QuotationClientDecision from "@/components/QuotationClientDecision";
import QuotationApprovals from "@/components/QuotationApprovals";
import QuotationSendToClient from "@/components/QuotationSendToClient";
import { formatAmount, formatDate, formatDateTime } from "@/lib/format";
import { ADDON_REQUEST_STATUS } from "@/lib/addons";
import { CLIENT_STATUS, QUOTATION_API, QUOTATION_TYPES } from "@/lib/quotation";
import { useCan } from "@/lib/roles";
import { ALL_BRANCHES } from "@/lib/team";
import { useApiData } from "@/lib/useApi";

/**
 * lead — /leads/details (for an add-on: { id, full_name, company_name,
 * branch_name } is enough); type — "tentative" (default) / "final" /
 * "addon"; addonRequest — the add-on request (type "addon"); onSaved()
 * reloads the lead (booking pre-fills from the quotation).
 */
export default function LeadQuotation({ lead, type = "tentative", addonRequest = null, onSaved }) {
  const can = useCan();
  const kind = QUOTATION_TYPES[type];
  const isFinal = type === "final";
  const isAddon = type === "addon";
  // Final: the site's measurement in use ({ version, submitted_at }) — needed to create it.
  const measured = lead.site?.latest_measurement || null;
  const quotation = useApiData(kind.path, isAddon ? { addon_request_id: addonRequest.id } : { lead_id: lead.id }, { branchId: ALL_BRANCHES });
  // "create" | "update" | null — which form is open.
  const [editing, setEditing] = useState(null);
  const q = quotation.data;
  const current = q?.revisions[0] || null;
  // The current revision with its items, to start the update from.
  const currentItems = useApiData(editing === "update" && current ? QUOTATION_API.revision : null, { revision_id: current?.id }, { branchId: ALL_BRANCHES });
  // A new final quotation starts from the tentative one's current lines.
  const tentative = useApiData(isFinal && editing === "create" ? QUOTATION_API.tentative : null, { lead_id: lead.id }, { branchId: ALL_BRANCHES });
  const tentativeCurrentId = tentative.data?.revisions[0]?.id || null;
  const tentativeItems = useApiData(tentativeCurrentId ? QUOTATION_API.revision : null, { revision_id: tentativeCurrentId }, { branchId: ALL_BRANCHES });

  if (!can("quotations.view")) return null;

  function saved() {
    setEditing(null);
    quotation.reload();
    onSaved();
  }

  if (editing === "create") {
    if (isFinal) {
      const loadError = tentative.error || tentativeItems.error;
      if (loadError) return <LoadError error={loadError} onRetry={tentative.error ? tentative.reload : tentativeItems.reload} />;
      const ready = tentative.data !== null ? !tentativeCurrentId || tentativeItems.data?.id === tentativeCurrentId : !tentative.loading;
      if (!ready) return <div className="wf-empty">Loading the tentative quotation…</div>;
    }
    const startFrom = isAddon ? addonStart(lead, addonRequest) : isFinal && tentativeCurrentId ? tentativeItems.data : null;
    return (
      <QuotationForm
        lead={lead}
        type={type}
        revision={startFrom}
        addonRequestId={isAddon ? addonRequest.id : null}
        onSaved={saved}
        onCancel={() => setEditing(null)}
      />
    );
  }
  if (editing === "update") {
    if (currentItems.error) return <LoadError error={currentItems.error} onRetry={currentItems.reload} />;
    if (!currentItems.data || currentItems.data.id !== current.id) return <div className="wf-empty">Loading quotation…</div>;
    return <QuotationForm lead={lead} type={type} quotation={q} revision={currentItems.data} onSaved={saved} onCancel={() => setEditing(null)} />;
  }

  const canCreate = can("quotations.add") && (isAddon ? addonRequest.request_status === ADDON_REQUEST_STATUS.OPEN : !isFinal || measured);
  // Final: a newer measurement than the current version.
  const newerMeasurement = isFinal && q && measured && current && new Date(measured.submitted_at) > new Date(current.created_at);

  const pdfLink = (r, label = "Download PDF") =>
    r.pdf_url ? (
      <a href={r.pdf_url} target="_blank" rel="noopener noreferrer" className="wf-link-btn">
        {label} ↗
      </a>
    ) : (
      <span className="wf-sub">PDF not generated</span>
    );

  return (
    <Box
      title={q ? `${kind.label} ${q.quotation_no}` : kind.label}
      right={
        q
          ? can("quotations.edit") &&
            // Approved by the client = locked (undo the approval to revise).
            q.client_status !== CLIENT_STATUS.APPROVED && (
              <button type="button" className="wf-link-btn" onClick={() => setEditing("update")}>
                {q.has_draft ? "Edit Draft" : "Update Quotation"}
              </button>
            )
          : canCreate && (
              <button type="button" className="wf-link-btn" onClick={() => setEditing("create")}>
                {`+ Create ${kind.label}`}
              </button>
            )
      }
    >
      <LoadError error={quotation.error} onRetry={quotation.reload} />
      {!quotation.data && quotation.loading ? (
        <div className="wf-empty">Loading quotation…</div>
      ) : !q ? (
        !quotation.error && (
          <div className="wf-empty">
            {isAddon
              ? can("quotations.add")
                ? "No add-on quotation yet — make it from the items the supervisor marked."
                : "No add-on quotation yet — Sales makes it from the items the supervisor marked."
              : isFinal && !measured
              ? "The Final Quotation can be made once the site's supervisor uploads the measurement."
              : isFinal
                ? can("quotations.add")
                  ? `No final quotation yet — make it from the site's measurement v${measured.version}.`
                  : `No final quotation yet — Sales makes it from the site's measurement v${measured.version}.`
                : "No tentative quotation for this lead yet."}
          </div>
        )
      ) : (
        <>
          {newerMeasurement && (
            <Alert tone="info">{`Measurement v${measured.version} was uploaded after this version — update the quotation if the measurements changed.`}</Alert>
          )}
          <DetailGroup title={`Current — ${current.ref_no}${current.is_draft ? " (Draft)" : ""}`}>
            <Detail label="Party">{current.party_name}</Detail>
            <Detail label="Date">{formatDate(current.quotation_date)}</Detail>
            <Detail label="Total Area">{`${Number(current.total_area).toLocaleString("en-IN")} sq.ft`}</Detail>
            {Number(current.discount_amount) > 0 && <Detail label="Discount">{`− ${formatAmount(current.discount_amount)}`}</Detail>}
            <Detail label="Total (before GST)">{formatAmount(current.total)}</Detail>
            <Detail label={`GST @ ${current.gst_rate}%`}>{formatAmount(current.gst_amount)}</Detail>
            <Detail label="Grand Total">
              <strong>{formatAmount(current.grand_total)}</strong>
            </Detail>
            <Detail label="PDF">{pdfLink(current)}</Detail>
          </DetailGroup>
          <QuotationApprovals revision={current} />
          <QuotationSendToClient quotation={q} onSent={(updated) => quotation.patch(() => updated)} />
          <QuotationClientDecision
            quotation={q}
            label={kind.label}
            isFinal={isFinal || isAddon}
            onDecided={(updated) => {
              quotation.patch(() => updated);
              onSaved();
            }}
          />
          <div className="wf-field">
            <label>History ({q.revisions.length})</label>
            <DataTable
              columns={["Version", "Saved", "By", "Grand Total", "Reason", "Sent", "PDF"]}
              rows={q.revisions.map((r) => [
                <span key="v">
                  <strong>{r.ref_no}</strong> {r.is_draft && <Badge tone="pending">Draft</Badge>}
                </span>,
                formatDateTime(r.is_draft ? r.updated_at : r.created_at),
                r.created_by_name || "—",
                formatAmount(r.grand_total),
                r.remark || (r.revision === 0 ? "First version" : "—"),
                r.sends?.length ? formatDateTime(r.sends[0].sent_at) : "—",
                <span key="p">{pdfLink(r, "PDF")}</span>,
              ])}
            />
          </div>
        </>
      )}
    </Box>
  );
}

// A new add-on quotation starts from the request's items, at each
// product's price now (QuotationForm's revision shape).
function addonStart(lead, request) {
  return {
    party_name: lead.company_name || lead.full_name,
    place: lead.branch_name || "",
    items: request.items.map((i) => ({
      category_id: i.category_id,
      category_name: i.category_name,
      product_id: i.product_id,
      product_name: i.product_name,
      area: i.area,
      colour_pattern: i.colour_pattern || "",
      quantity: i.quantity,
      current_price: i.current_price,
    })),
    freight: 0,
    round_off: 0,
  };
}
