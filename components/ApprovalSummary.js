// What an approval request asks for, in one line, per type (POST
// /api/admin/approvals/* items) — on the Approvals list and request page.
// Add a type here when the API gets one (services/approval.service.js).

import { formatAmount } from "@/lib/format";

const SUMMARIES = {
  // Mark a lead Booked without the full token: payload { to_status_name,
  // token_paid, token_min_amount, tentative_area, tentative_quotation_amount }.
  token_bypass: (a) => {
    const p = a.payload || {};
    const token = p.token_paid ? `${formatAmount(p.token_paid)} token received` : "no token received";
    const deal = [
      p.tentative_quotation_amount && `quotation ${formatAmount(p.tentative_quotation_amount)}`,
      p.tentative_area && `${Number(p.tentative_area).toLocaleString("en-IN")} sq.ft`,
    ].filter(Boolean);
    return (
      `Mark ${a.lead_name || "the lead"} ${p.to_status_name || "Booked"} with ${token}` +
      `${p.token_min_amount ? ` (minimum ${formatAmount(p.token_min_amount)})` : ""}` +
      `${deal.length ? ` — tentative ${deal.join(", ")}` : ""}`
    );
  },
  // A quotation revision with a line discount above its type's limit:
  // payload { quotation_no, quotation_type, party_name, grand_total,
  // discount_amount, max_discount_pct, limit_pct }.
  quotation_discount: (a) => {
    const p = a.payload || {};
    return (
      `${a.title} — ${p.party_name || a.lead_name || "the client"}, grand total ${formatAmount(p.grand_total)}` +
      `${Number(p.discount_amount) > 0 ? `, discount ${formatAmount(p.discount_amount)}` : ""}`
    );
  },
  // A Final Quotation revision Accounts approves before the client.
  quotation_accounts: (a) => {
    const p = a.payload || {};
    return (
      `${a.title} — ${p.party_name || a.lead_name || "the client"}, grand total ${formatAmount(p.grand_total)}` +
      `${Number(p.discount_amount) > 0 ? ` after ${formatAmount(p.discount_amount)} discount` : ""}`
    );
  },
};

export function ApprovalSummary({ approval }) {
  const summary = SUMMARIES[approval.type];
  return <span>{summary ? summary(approval) : approval.title}</span>;
}
