"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import OrderPayments from "@/components/OrderPayments";
import OrderChallans from "@/components/OrderChallans";
import { LoadError } from "@/components/ui";
import { ORDER_API, orderBody, orderHref } from "@/lib/orders";
import { useCan } from "@/lib/roles";
import { ALL_BRANCHES } from "@/lib/team";
import { useApiData } from "@/lib/useApi";

// One lead's Order & Payments, for Accounts (who may not open leads): the
// customer, the approved Final Quotation, the payment plan, payments and
// the order. Notifications about orders link here. ?quotation=<id> = one
// of the lead's add-on orders (an approved add-on quotation) instead of
// the Final Quotation's.
export default function OrderPage() {
  return (
    <Suspense fallback={<div className="wf-empty">Loading order…</div>}>
      <Order />
    </Suspense>
  );
}

function Order() {
  const { leadId } = useParams();
  const quotationId = useSearchParams().get("quotation") || null;
  const can = useCan();
  const summary = useApiData(ORDER_API.summary, orderBody(leadId, quotationId), { branchId: ALL_BRANCHES });
  // Bumped after a payment / the order is created — reloads Delivery Challans.
  const [challanRefresh, setChallanRefresh] = useState(0);
  // Bumped after a challan / marking it fully dispatched — reloads Order & Payments.
  const [orderRefresh, setOrderRefresh] = useState(0);
  const s = summary.data;

  if (!s) {
    if (summary.error?.status === 404) {
      return (
        <div className="wf-noaccess">
          <div className="wf-noaccess-icon">🔒</div>
          <h1 className="wf-h1" style={{ justifyContent: "center" }}>
            Order not found
          </h1>
          <p className="wf-sub">It doesn&apos;t exist, or it isn&apos;t in your branches or your records.</p>
          <Link href="/orders" className="wf-btn primary">
            Back to orders
          </Link>
        </div>
      );
    }
    return summary.error ? <LoadError error={summary.error} onRetry={summary.reload} /> : <div className="wf-empty">Loading order…</div>;
  }

  return (
    <div>
      <div className="wf-crumb">
        Site Execution / <Link href="/orders">Orders</Link>
      </div>
      <div className="wf-queue-head">
        <div>
          <h1 className="wf-h1">{s.orders.length ? `${s.orders.map((o) => o.order_no).join(", ")} — ${s.lead.company_name || s.lead.full_name}` : s.lead.company_name || s.lead.full_name}</h1>
          <p className="wf-sub">
            {[quotationId && s.quotation && `Add-on ${s.quotation.quotation_no}`, s.lead.company_name && s.lead.full_name, s.lead.site && `Site ${s.lead.site.site_code}`, s.lead.branch_name && `Branch: ${s.lead.branch_name}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {can("leads.view") && (
          <Link href={`/leads/${s.lead.id}`} className="wf-btn" style={{ marginBottom: 18 }}>
            Open Lead →
          </Link>
        )}
      </div>
      {quotationId && (
        <p className="wf-sub">
          {"An add-on order has its own payments and order parts. "}
          <Link href={orderHref(leadId)} className="wf-link-btn">
            Open the Final Quotation&rsquo;s order →
          </Link>
        </p>
      )}
      <OrderPayments leadId={leadId} quotationId={quotationId} refreshKey={orderRefresh} onChanged={() => setChallanRefresh((n) => n + 1)} />
      <OrderChallans leadId={leadId} refreshKey={challanRefresh} onChanged={() => setOrderRefresh((n) => n + 1)} />
    </div>
  );
}
