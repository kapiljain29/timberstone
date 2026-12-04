"use client";

// The rows of one Daily Site Report — a card per contractor: initial,
// name, product · area, labour (or Absent) and days-left (or Work
// complete) badges, remark (an absent contractor's reason), photo
// thumbnails. Every photo of the report opens in one viewer, captioned
// with its contractor. Shared by the panel's site DSR tab
// (components/SiteDsrs.js) and the Supervisor app's DSR page; `compact`
// stacks the badges under the name for the phone.

import { Badge } from "@/components/ui";
import ImageGallery, { toSlides, useImageViewer } from "@/components/ImageGallery";
import { contractorLabel } from "@/lib/dsr";
import { formatDate } from "@/lib/format";

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// A report's totals: { labour, absent / completed (contractors), longest (most days left), photos }.
export function dsrTotals(report) {
  return {
    labour: report.items.reduce((sum, i) => sum + i.labour_count, 0),
    absent: report.items.filter((i) => i.is_absent).length,
    completed: report.items.filter((i) => i.is_completed).length,
    longest: Math.max(0, ...report.items.map((i) => i.remaining_days)),
    photos: report.items.reduce((sum, i) => sum + i.images.length, 0),
  };
}

// Remaining days → badge: done (0), soon (≤ 3) or still going.
function RemainingBadge({ days }) {
  if (days === 0) return <Badge tone="done">Done</Badge>;
  return <Badge tone={days <= 3 ? "pending" : "idle"}>{`${plural(days, "day", "days")} left`}</Badge>;
}

export default function DsrRows({ report: r, compact = false }) {
  const viewer = useImageViewer();
  const slides = r.items.flatMap((i) =>
    toSlides(i.images, {
      title: `${contractorLabel(i)} — ${formatDate(r.report_date)}`,
      description: i.remark || undefined,
    })
  );
  // Where a row's photos start among the report's slides.
  const firstSlide = (index) => r.items.slice(0, index).reduce((sum, i) => sum + i.images.length, 0);

  return (
    <>
      <ul className={`wf-dsr-rows${compact ? " compact" : ""}`}>
        {r.items.map((i, n) => (
          <li key={i.id} className={`wf-dsr-row${i.is_absent ? " absent" : i.is_completed ? " completed" : ""}`}>
            <div className="wf-dsr-row-head">
              <span className="wf-dsr-avatar" aria-hidden="true">
                {i.contractor_name.charAt(0).toUpperCase()}
              </span>
              <div className="wf-dsr-who">
                <strong>{i.contractor_name}</strong>
                <span className="wf-sub">{`${i.product_name} · ${i.area_label}`}</span>
              </div>
              <div className="wf-dsr-metrics">
                {i.is_absent ? <Badge tone="risk">Absent</Badge> : <Badge tone="current">{plural(i.labour_count, "labour", "labour")}</Badge>}
                {i.is_completed ? <Badge tone="done">✓ Work complete</Badge> : <RemainingBadge days={i.remaining_days} />}
              </div>
            </div>
            {i.remark && (
              <p className="wf-dsr-remark">
                {i.is_absent && <strong>Reason: </strong>}
                {i.remark}
              </p>
            )}
            {i.images.length > 0 && (
              <div className="wf-dsr-photos">
                <ImageGallery images={i.images} onOpen={(index) => viewer.open(slides, firstSlide(n) + index)} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {viewer.viewer}
    </>
  );
}
