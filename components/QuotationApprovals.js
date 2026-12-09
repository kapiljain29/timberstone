"use client";

// A quotation's internal approvals before it goes to the client, in its
// card (the current revision's `approval` from /quotations/tentative |
// final | addon): a line discount above the type's limit (decided on the
// Approvals screen by Approvals → Approve) and, for a Final Quotation when
// Site Settings asks for it, Accounts' approval (Quotations → Accounts
// Approval — after the discount one). Shows each step's state and the
// requests with who decided and their comment; pending ones link to the
// request on the Approvals screen. Nothing when neither was needed.

import Link from "next/link";
import { Alert, Badge, Detail, DetailGroup } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { INTERNAL_STATUS, INTERNAL_STATUS_LABELS, internalStatusTone } from "@/lib/quotation";
import { useCan } from "@/lib/roles";

const STEPS = [
  { key: "discount_status", label: "Discount above limit", type: "quotation_discount" },
  { key: "accounts_status", label: "Accounts approval", type: "quotation_accounts" },
];

const REQUEST_STATUS_LABELS = { pending: "Waiting", approved: "Approved", rejected: "Rejected", cancelled: "Replaced" };

/**
 * revision — the quotation's current revision (with `approval`).
 */
export default function QuotationApprovals({ revision }) {
  const can = useCan();
  const a = revision.approval;
  const steps = STEPS.filter((s) => a && a[s.key] !== INTERNAL_STATUS.NOT_REQUIRED);
  if (!steps.length) return null;
  const requests = a.requests || [];

  return (
    <>
      <DetailGroup title="Approval Before the Client">
        {steps.map((s) => {
          const pending = requests.find((r) => r.type === s.type && r.approval_status === "pending");
          return (
            <Detail key={s.key} label={s.label}>
              <Badge tone={internalStatusTone(a[s.key])}>{INTERNAL_STATUS_LABELS[a[s.key]] || a[s.key]}</Badge>
              {pending && can("approvals.view") && (
                <>
                  {" "}
                  <Link href={`/approvals/${pending.id}`} className="wf-link-btn">
                    Open request →
                  </Link>
                </>
              )}
            </Detail>
          );
        })}
      </DetailGroup>
      {a.blocked_reason && <Alert tone="info">{a.blocked_reason}</Alert>}
      {requests.length > 0 && (
        <ul className="wf-list">
          {requests.map((r) => (
            <li key={r.id}>
              <span>
                <strong>{STEPS.find((s) => s.type === r.type)?.label || r.type}</strong>
                {` · ${REQUEST_STATUS_LABELS[r.approval_status] || r.approval_status}`}
                {r.decided_by_name ? ` by ${r.decided_by_name}` : ""}
                {r.decision_comment ? ` · “${r.decision_comment}”` : ""}
                {r.type === "quotation_discount" && r.reason ? <span className="wf-list-muted">{` · Reason: ${r.reason}`}</span> : null}
              </span>
              <span className="wf-list-muted wf-nowrap">{formatDateTime(r.decided_at || r.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
