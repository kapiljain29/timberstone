"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoadError } from "@/components/ui";
import { MEmpty, MIcon } from "@/components/MobileUI";
import { formatDateTime } from "@/lib/format";
import { NOTIFICATION_API, appLink, notificationsChanged } from "@/lib/notifications";
import { useApiData, useSubmit } from "@/lib/useApi";

const PAGE = 30;
// The API's largest page size.
const MAX = 100;
const FILTERS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
];

// The signed-in supervisor's notifications (POST /api/admin/notifications/list
// — the same as the panel's bell): newest first, unread marked. Tapping one
// marks it read and opens its page in the app (appLink() — e.g. a dispatched
// challan → the site's Material Delivery). Mark all read; Show more.
export default function MobileNotificationsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(PAGE);
  const list = useApiData(NOTIFICATION_API.list, { page: 1, limit, unread_only: filter === "unread" });
  const markRead = useSubmit({ fieldErrorsInToast: true });
  const items = list.data?.items || [];
  const unread = list.data?.unread || 0;
  const total = list.data?.pagination?.total || 0;

  async function mark(ids) {
    const done = await markRead.post(NOTIFICATION_API.markRead, ids ? { ids } : {}, { notify: !ids });
    if (done) {
      list.reload();
      notificationsChanged();
    }
    return done;
  }

  async function open(n) {
    if (!n.read) await mark([n.id]);
    const to = appLink(n.link);
    if (to) router.push(to);
  }

  return (
    <div>
      <h1 className="wf-mtitle">Alerts</h1>
      <p className="wf-msub">{unread ? `${unread} unread` : "You're all caught up."}</p>

      <div className="wf-mchips">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`wf-mchip${filter === f.id ? " active" : ""}`}
            onClick={() => {
              setFilter(f.id);
              setLimit(PAGE);
            }}
          >
            {f.label}
          </button>
        ))}
        {unread > 0 && (
          <button type="button" className="wf-mchip" onClick={() => mark(null)} disabled={markRead.submitting}>
            Mark all read
          </button>
        )}
      </div>

      <LoadError error={list.error} onRetry={list.reload} />
      {!list.data ? (
        !list.error && <div className="wf-empty">Loading alerts…</div>
      ) : items.length === 0 ? (
        <MEmpty icon="bell" title={filter === "unread" ? "No unread alerts" : "No alerts yet"} sub="Dispatches, approvals and site updates show up here." />
      ) : (
        <div className="wf-mlist">
          {items.map((n) => (
            <button key={n.id} type="button" className={`wf-malert wf-malert-btn${n.read ? "" : " unread"}`} onClick={() => open(n)}>
              <span className={`wf-malert-icon ${n.read ? "ok" : "warn"}`}>
                <MIcon name="bell" size={17} />
              </span>
              <span className="wf-malert-body">
                <span className="wf-malert-text">{n.title}</span>
                {n.body && <span className="wf-malert-detail">{n.body}</span>}
                <span className="wf-malert-when">{formatDateTime(n.created_at)}</span>
              </span>
              {!n.read && <span className="wf-malert-dot" />}
            </button>
          ))}
        </div>
      )}
      {items.length < total && limit < MAX && (
        <button type="button" className="wf-mexit neutral" style={{ width: "100%", border: 0, cursor: "pointer" }} onClick={() => setLimit((l) => Math.min(l + PAGE, MAX))}>
          Show more
        </button>
      )}
    </div>
  );
}
