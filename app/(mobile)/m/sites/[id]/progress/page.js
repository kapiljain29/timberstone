"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Badge, FieldError, LoadError } from "@/components/ui";
import ImageGallery from "@/components/ImageGallery";
import { useConfirm } from "@/components/ConfirmDialog";
import { MCard, MEmpty, MIcon } from "@/components/MobileUI";
import MPhotoPicker from "@/components/MPhotoPicker";
import { formatDateTime } from "@/lib/format";
import { ALL_BRANCHES, useSupervisorSite } from "@/lib/team";
import { useSubmit } from "@/lib/useApi";
import { WORK_PROGRESS_API, WORK_PROGRESS_MAX_PHOTOS, WORK_PROGRESS_PHOTO_FIELD, workProgressTone } from "@/lib/workProgress";

// 50% Work Completed for one of the supervisor's sites (Supervisor app):
// the latest report from /api/mobile/sites/details `work_progress` (pending
// for the Operation Head's approval, approved, or rejected with the reason)
// and — when it can be sent (`can_request`: material is in and none is
// pending / approved) — the form: an optional note and site photos,
// confirmed → /api/mobile/sites/work-progress/create (multipart). The
// site's Operation Head is notified to approve or reject it.
export default function MobileWorkProgressPage() {
  const { id } = useParams();
  const site = useSupervisorSite(id);
  const s = site.data;
  const backHref = `/m/sites/${id}`;

  if (!s) {
    return (
      <div>
        <Link href={backHref} className="wf-mback">
          <MIcon name="back" size={16} /> Site
        </Link>
        {site.error?.status === 404 ? (
          <MEmpty icon="alert" title="Site not found" sub="It isn't one of your sites any more." />
        ) : site.error ? (
          <LoadError error={site.error} onRetry={site.reload} />
        ) : (
          <div className="wf-empty">Loading site…</div>
        )}
      </div>
    );
  }

  const wp = s.work_progress;
  const p = wp.latest;

  return (
    <div>
      <Link href={backHref} className="wf-mback">
        <MIcon name="back" size={16} /> {s.site_code}
      </Link>
      <h1 className="wf-mtitle">50% Work Completed</h1>
      <p className="wf-msub">{`${s.site_name} · mark it once half the work is done — the Operation Head approves it.`}</p>

      {p && (
        <MCard title={p.milestone_label} right={<Badge tone={workProgressTone(p.request_status)}>{p.status_label}</Badge>}>
          <div>
            <span className="wf-mlabel">Reported</span>
            {`${formatDateTime(p.requested_at)} by ${p.requested_by_name || "—"}`}
          </div>
          {p.remark && (
            <div className="wf-mnote">
              <span className="wf-mlabel">Your note</span>
              {p.remark}
            </div>
          )}
          {p.photos.length > 0 && <ImageGallery images={p.photos} caption={`${p.milestone_label} — ${s.site_name}`} description={p.remark || undefined} />}
          {p.decided_at && (
            <div className="wf-mnote">
              <span className="wf-mlabel">{`${p.status_label} by ${p.decided_by_name || "—"} · ${formatDateTime(p.decided_at)}`}</span>
              {p.decision_comment || null}
            </div>
          )}
        </MCard>
      )}

      {wp.can_request ? (
        <ReportForm siteId={s.id} again={Boolean(p)} onSent={site.reload} />
      ) : (
        !p && <MEmpty icon="lock" title="Not yet" sub={wp.blocked_reason} />
      )}
    </div>
  );
}

// Note + photos, confirmed, then sent for the Operation Head's approval.
function ReportForm({ siteId, again, onSent }) {
  const save = useSubmit();
  const [confirm, confirmDialog] = useConfirm();
  const [remark, setRemark] = useState("");
  const [photos, setPhotos] = useState([]);

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await confirm({
      title: "Mark 50% work completed?",
      message: "It goes to the Operation Head for approval and shows on the site as pending until they decide. This can't be undone.",
      confirmLabel: "Send for Approval",
      tone: "primary",
    });
    if (!ok) return;
    const body = new FormData();
    body.append("site_id", siteId);
    if (remark.trim()) body.append("remark", remark.trim());
    photos.forEach((file) => body.append(WORK_PROGRESS_PHOTO_FIELD, file));
    if (await save.upload(WORK_PROGRESS_API.create, body, { branchId: ALL_BRANCHES })) {
      setRemark("");
      setPhotos([]);
      onSent();
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <MCard title={again ? "Report It Again" : "Mark 50% Work Completed"}>
        <div className="wf-field">
          <label htmlFor="wp-remark">Note (optional)</label>
          <textarea
            id="wp-remark"
            className="wf-input"
            rows={3}
            maxLength={2000}
            placeholder="e.g. Base coat done on all walls; texture started in the living room"
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            disabled={save.submitting}
          />
          <FieldError>{save.fieldErrors.remark}</FieldError>
        </div>
        <MPhotoPicker
          id="wp-photos"
          label={`Site Photos (optional, up to ${WORK_PROGRESS_MAX_PHOTOS})`}
          hint="Show the work done so far."
          files={photos}
          onChange={(files) => setPhotos(files.slice(0, WORK_PROGRESS_MAX_PHOTOS))}
          disabled={save.submitting}
          error={save.fieldErrors[WORK_PROGRESS_PHOTO_FIELD]}
        />
        <button type="submit" className="wf-btn primary wf-mblock" disabled={save.submitting}>
          <MIcon name="check" size={18} /> {save.submitting ? "Sending…" : "Mark 50% Work Completed"}
        </button>
      </MCard>
      {confirmDialog}
    </form>
  );
}
