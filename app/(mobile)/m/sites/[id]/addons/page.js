"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Badge, FieldError, LoadError } from "@/components/ui";
import Autocomplete from "@/components/Autocomplete";
import { MCard, MEmpty, MIcon, MSectionTitle } from "@/components/MobileUI";
import { ADDON_API, addonItemLabel, addonTone } from "@/lib/addons";
import { formatDateTime } from "@/lib/format";
import { sqft } from "@/lib/materialRequests";
import { ALL_BRANCHES } from "@/lib/team";
import { useApiData, useSubmit } from "@/lib/useApi";

// Add-on Work for a site (Supervisor app): mark that the site needs add-on
// work (POST /api/mobile/sites/addons → can_request, areas, the approved
// Final Quotation's lines, the site's requests). Each item is a quotation
// line or another product (searched in the Products master), with its
// area, approximate quantity (sq.ft) and an optional remark; plus a note.
// Sales, the order team and the Operation Head are told; Sales sends the
// client an add-on quotation (or closes it with the reason).
export default function MobileAddonsPage() {
  const { id } = useParams();
  const page = useApiData(ADDON_API.app, { site_id: id }, { branchId: ALL_BRANCHES });
  const d = page.data;

  return (
    <div>
      <Link href={`/m/sites/${id}`} className="wf-mback">
        <MIcon name="back" size={16} /> Site
      </Link>
      <h1 className="wf-mtitle">Add-on Work</h1>
      <p className="wf-msub">Mark extra work the site needs — items from the quotation or new products. Sales sends the client an add-on quotation.</p>

      {!d ? (
        page.error?.status === 404 ? (
          <MEmpty icon="alert" title="Site not found" sub="It isn't one of your sites any more." />
        ) : page.error ? (
          <LoadError error={page.error} onRetry={page.reload} />
        ) : (
          <div className="wf-empty">Loading…</div>
        )
      ) : (
        <>
          {d.can_request ? (
            <AddonForm siteId={id} lines={d.lines} areas={d.areas} onSent={page.reload} />
          ) : (
            <MEmpty icon="lock" title="Not yet" sub={d.blocked_reason} />
          )}

          {d.requests.length > 0 && <MSectionTitle>Add-on work marked</MSectionTitle>}
          {d.requests.map((r) => (
            <MCard key={r.id} title={formatDateTime(r.created_at)} right={<Badge tone={addonTone(r.request_status)}>{r.status_label}</Badge>}>
              <ul className="wf-mitems">
                {r.items.map((i) => (
                  <li key={i.id}>
                    <span>
                      {addonItemLabel(i)}
                      {!i.in_quotation && " · New"}
                      {i.remark && <span className="wf-mpick-meta">{i.remark}</span>}
                    </span>
                    <strong>{sqft(i.quantity)}</strong>
                  </li>
                ))}
              </ul>
              {r.note && (
                <div className="wf-mnote">
                  <span className="wf-mlabel">Note</span>
                  {r.note}
                </div>
              )}
              {r.quotation && (
                <div className="wf-mnote">
                  <span className="wf-mlabel">Add-on Quotation</span>
                  {`${r.quotation.quotation_no} · ${r.quotation.client_status_label}`}
                </div>
              )}
              {r.closed_at && (
                <div className="wf-mnote">
                  <span className="wf-mlabel">{`Closed by ${r.closed_by_name || "—"} · ${formatDateTime(r.closed_at)}`}</span>
                  {r.close_reason}
                </div>
              )}
            </MCard>
          ))}
        </>
      )}
    </div>
  );
}

// "quotation" = a line of the approved Final Quotation; "product" = another product.
const SOURCE = { QUOTATION: "quotation", PRODUCT: "product" };
const newRow = (areas) => ({ source: SOURCE.QUOTATION, quotation_item_id: "", product_id: "", product_name: "", area: areas[0]?.value || "", quantity: "", remark: "" });

// One card per item: from the quotation (pick the line — its area is
// suggested) or another product (search), the area, quantity and remark.
function AddonForm({ siteId, lines, areas, onSent }) {
  const save = useSubmit();
  const [rows, setRows] = useState(() => [newRow(areas)]);
  const [note, setNote] = useState("");
  const hasLines = lines.length > 0;

  const patch = (index, changes) => setRows((rs) => rs.map((r, i) => (i === index ? { ...r, ...changes } : r)));
  const remove = (index) => setRows((rs) => rs.filter((_, i) => i !== index));
  // The first message about row n (items.n, items.n.area, items.n.quantity …).
  const errorFor = (n) => {
    const key = Object.keys(save.fieldErrors).find((k) => k === `items.${n}` || k.startsWith(`items.${n}.`));
    return key ? save.fieldErrors[key] : null;
  };

  function pickLine(index, lineId) {
    const line = lines.find((l) => l.id === lineId);
    patch(index, { quotation_item_id: lineId, area: line ? line.area : rows[index].area });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const sent = await save.post(
      ADDON_API.create,
      {
        site_id: siteId,
        note: note.trim() || undefined,
        items: rows.map((r) => ({
          ...(r.source === SOURCE.QUOTATION ? { quotation_item_id: r.quotation_item_id || null } : { product_id: r.product_id || null }),
          area: r.area,
          quantity: r.quantity === "" ? null : Number(r.quantity),
          remark: r.remark.trim() || undefined,
        })),
      },
      { branchId: ALL_BRANCHES }
    );
    if (sent) {
      setRows([newRow(areas)]);
      setNote("");
      onSent();
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {rows.map((r, index) => (
        <MCard
          key={index}
          title={`Item ${index + 1}`}
          right={
            rows.length > 1 && (
              <button type="button" className="wf-link-btn" onClick={() => remove(index)} disabled={save.submitting}>
                Remove
              </button>
            )
          }
        >
          {hasLines && (
            <div className="wf-mchips" role="group" aria-label={`Item ${index + 1} from`}>
              {[
                { value: SOURCE.QUOTATION, label: "From quotation" },
                { value: SOURCE.PRODUCT, label: "Other product" },
              ].map((o) => (
                <button
                  key={o.value}
                  type="button"
                  className={`wf-mchip${r.source === o.value ? " active" : ""}`}
                  aria-pressed={r.source === o.value}
                  onClick={() => patch(index, { source: o.value })}
                  disabled={save.submitting}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}
          {r.source === SOURCE.QUOTATION && hasLines ? (
            <div className="wf-field">
              <label htmlFor={`addon-line-${index}`}>Quotation item</label>
              <select
                id={`addon-line-${index}`}
                className="wf-select"
                required
                value={r.quotation_item_id}
                onChange={(e) => pickLine(index, e.target.value)}
                disabled={save.submitting}
              >
                <option value="">Select item</option>
                {lines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {`${addonItemLabel(l)} (quoted ${sqft(l.quantity)})`}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="wf-field">
              <label htmlFor={`addon-product-${index}`} className="wf-required">
                Product
              </label>
              <Autocomplete
                id={`addon-product-${index}`}
                ariaLabel={`Product, item ${index + 1}`}
                placeholder="Search product"
                path={ADDON_API.products}
                text={r.product_name}
                // Typing again un-picks the product until one is chosen.
                onTextChange={(t) => patch(index, { product_name: t, product_id: "" })}
                onPick={(p) => patch(index, { product_id: p.id, product_name: p.product_name })}
                optionLabel={(p) => p.product_name}
                emptyLabel="No products match"
                disabled={save.submitting}
              />
            </div>
          )}
          <div className="wf-grid wf-grid-2">
            <div className="wf-field">
              <label htmlFor={`addon-area-${index}`}>Area</label>
              <select
                id={`addon-area-${index}`}
                className="wf-select"
                required
                value={r.area}
                onChange={(e) => patch(index, { area: e.target.value })}
                disabled={save.submitting}
              >
                {areas.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="wf-field">
              <label htmlFor={`addon-qty-${index}`}>Approx. sq.ft</label>
              <input
                id={`addon-qty-${index}`}
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                required
                className="wf-input"
                placeholder="Qty"
                value={r.quantity}
                onChange={(e) => patch(index, { quantity: e.target.value })}
                disabled={save.submitting}
              />
            </div>
          </div>
          <div className="wf-field">
            <label htmlFor={`addon-remark-${index}`}>Remark</label>
            <input
              id={`addon-remark-${index}`}
              className="wf-input"
              maxLength={1000}
              placeholder="e.g. Boundary wall, outer side"
              value={r.remark}
              onChange={(e) => patch(index, { remark: e.target.value })}
              disabled={save.submitting}
            />
          </div>
          <FieldError>{errorFor(index)}</FieldError>
        </MCard>
      ))}

      <MCard title="Note & Send">
        {/* Errors about the list as a whole (e.g. too many items). */}
        <FieldError>{save.fieldErrors.items}</FieldError>
        <button type="button" className="wf-btn wf-mblock" onClick={() => setRows((rs) => [...rs, newRow(areas)])} disabled={save.submitting}>
          + Add Another Item
        </button>
        <div className="wf-field">
          <label htmlFor="addon-note">Note for Sales</label>
          <textarea
            id="addon-note"
            className="wf-input"
            rows={3}
            maxLength={2000}
            placeholder="e.g. Client asked for texture on the boundary wall too"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={save.submitting}
          />
          <FieldError>{save.fieldErrors.note}</FieldError>
        </div>
        <button type="submit" className="wf-btn primary wf-mblock" disabled={save.submitting}>
          <MIcon name="checklist" size={18} /> {save.submitting ? "Sending…" : `Mark Add-on Work · ${rows.length} ${rows.length === 1 ? "item" : "items"}`}
        </button>
      </MCard>
    </form>
  );
}
