"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { LoadError } from "@/components/ui";
import { MEmpty, MIcon, MSectionTitle } from "@/components/MobileUI";
import DsrDateList from "@/components/DsrDateList";
import { dsrHref, dsrStatusLabel, useSiteDsrs } from "@/lib/dsr";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { CHALLAN_STATUS } from "@/lib/challans";
import { useSupervisorSite } from "@/lib/team";
import { WORK_PROGRESS_STATUS, workProgressHref } from "@/lib/workProgress";
import { HANDOVER_STAGE, handoverHref, handoverOpen } from "@/lib/handover";

// One of the supervisor's sites (POST /api/mobile/sites/details): customer,
// address, the steps they handle (Measurement, Material Delivery, Extra
// Material, Add-on Work, Daily Site Report, 50% Work Completed, Handover —
// both shown as pending for approval while the Operation Head decides) and the site's DSRs by date
// (tap one for its details). The other steps come back here as each is
// built on the API.
export default function MobileSiteDetailPage() {
  const { id } = useParams();
  const site = useSupervisorSite(id);
  const s = site.data;
  // The site's DSRs, once material reached the site (s.dsr.available).
  const reports = useSiteDsrs(id, { enabled: Boolean(s?.dsr.available) });
  const dsrList = reports.data?.items || [];

  if (!s) {
    return (
      <div>
        <Link href="/m/sites" className="wf-mback">
          <MIcon name="back" size={16} /> My Sites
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

  const lead = s.lead || {};
  const latest = s.measurements[0] || null;
  // Challans dispatched to the site and those still to confirm.
  const toConfirm = s.challans.filter((c) => c.delivery_status === CHALLAN_STATUS.DISPATCHED);
  // Today's DSR is due once material is in, while a contractor is still working.
  const dsrDue = s.dsr.available && !s.dsr.submitted_today && s.dsr.contractors_working > 0;
  // Nobody left to report on: every contractor complete (or none added yet).
  const noContractors = s.dsr.available && !s.dsr.submitted_today && s.dsr.contractors_working === 0;
  // 50% work completed: the latest report (pending / approved / rejected) or none.
  const progress = s.work_progress.latest;
  const progressStatus = progress ? progress.request_status : null;
  // Handover: the latest one (its stage — with the Operation Head, with the
  // client, handed over, rejected) or none.
  const handover = s.handover.latest;
  const handoverStage = handover ? handover.stage : null;
  const handedOver = handoverStage === HANDOVER_STAGE.HANDED_OVER;

  return (
    <div>
      <Link href="/m/sites" className="wf-mback">
        <MIcon name="back" size={16} /> My Sites
      </Link>

      <div className="wf-mproj-hero">
        <div className="wf-mproj-hero-id">{s.site_code}</div>
        <h1 className="wf-mproj-hero-title">{s.site_name}</h1>
        <div className="wf-mproj-hero-meta">
          <span>
            <MIcon name="user" size={13} /> {lead.company_name ? `${lead.full_name} · ${lead.company_name}` : lead.full_name}
          </span>
          {lead.mobile_number && (
            <a href={`tel:${lead.country_code || ""}${lead.mobile_number}`}>
              <MIcon name="phone" size={13} /> {formatPhone(lead.country_code, lead.mobile_number)}
            </a>
          )}
        </div>
        <div className="wf-mproj-hero-steps" style={{ whiteSpace: "pre-line" }}>
          <MIcon name="pin" size={13} /> {s.address}
        </div>
      </div>

      {progressStatus === WORK_PROGRESS_STATUS.PENDING && (
        <Link href={workProgressHref(s.id)} className="wf-mrow-note pending wf-mprogress-note">
          {`50% work completed — pending for the Operation Head's approval (reported ${formatDate(progress.requested_at)})`}
        </Link>
      )}

      {handoverOpen(handoverStage) && (
        <Link href={handoverHref(s.id)} className="wf-mrow-note pending wf-mprogress-note">
          {`Handover — ${handover.stage_label.toLowerCase()} (sent ${formatDate(handover.requested_at)})`}
        </Link>
      )}

      {handedOver ? (
        <Link href={handoverHref(s.id)} className="wf-mnext done">
          <span className="wf-mnext-label">
            Site handed over
            <strong>{formatDate(handover.handover_date)}</strong>
          </span>
          <span className="wf-mnext-go">
            <MIcon name="chevron" size={18} />
          </span>
        </Link>
      ) : latest && toConfirm.length > 0 ? (
        <Link href={`/m/sites/${s.id}/delivery`} className="wf-mnext">
          <span className="wf-mnext-label">
            Up next · Your task
            <strong>{`Confirm ${toConfirm.length === 1 ? "a delivery" : `${toConfirm.length} deliveries`}`}</strong>
          </span>
          <span className="wf-mnext-go">
            <MIcon name="chevron" size={18} />
          </span>
        </Link>
      ) : latest && dsrDue ? (
        <Link href={dsrHref(s.id)} className="wf-mnext">
          <span className="wf-mnext-label">
            Up next · Your task
            <strong>Submit today&apos;s DSR</strong>
          </span>
          <span className="wf-mnext-go">
            <MIcon name="chevron" size={18} />
          </span>
        </Link>
      ) : latest ? (
        <Link href={`/m/sites/${s.id}/measurement`} className="wf-mnext done">
          <span className="wf-mnext-label">
            Measurement uploaded · v{latest.version}
            <strong>{formatDateTime(latest.submitted_at)}</strong>
          </span>
          <span className="wf-mnext-go">
            <MIcon name="chevron" size={18} />
          </span>
        </Link>
      ) : (
        <Link href={`/m/sites/${s.id}/measurement`} className="wf-mnext">
          <span className="wf-mnext-label">
            Up next · Your task
            <strong>Upload the measurement</strong>
          </span>
          <span className="wf-mnext-go">
            <MIcon name="chevron" size={18} />
          </span>
        </Link>
      )}

      <MSectionTitle>Steps</MSectionTitle>
      <div className="wf-mtimeline">
        <Link href={`/m/sites/${s.id}/measurement`} className={`wf-mtimeline-row ${latest ? "done" : "current"}`}>
          <span className="wf-mtimeline-dot">{latest ? <MIcon name="check" size={14} /> : <MIcon name="ruler" size={14} />}</span>
          <span className="wf-mtimeline-body">
            <span className="wf-mtimeline-title">Measurement</span>
            <span className="wf-mtimeline-meta">
              {latest ? `v${latest.version} by ${latest.submitted_by_name || "—"}` : <span className="wf-mtag">Your task</span>}
            </span>
          </span>
          <span className="wf-mtimeline-chev">
            <MIcon name="chevron" size={16} />
          </span>
        </Link>
        <Link
          href={`/m/sites/${s.id}/delivery`}
          className={`wf-mtimeline-row ${toConfirm.length ? "current" : s.challans.length ? "done" : "locked"}`}
        >
          <span className="wf-mtimeline-dot">
            {s.challans.length && !toConfirm.length ? <MIcon name="check" size={14} /> : <MIcon name="truck" size={14} />}
          </span>
          <span className="wf-mtimeline-body">
            <span className="wf-mtimeline-title">Material Delivery</span>
            <span className="wf-mtimeline-meta">
              {toConfirm.length ? (
                <span className="wf-mtag">{`${toConfirm.length} to confirm`}</span>
              ) : s.challans.length ? (
                `${s.challans.length} ${s.challans.length === 1 ? "delivery" : "deliveries"} confirmed`
              ) : (
                "Nothing dispatched yet"
              )}
            </span>
          </span>
          <span className="wf-mtimeline-chev">
            <MIcon name="chevron" size={16} />
          </span>
        </Link>
        <Link href={`/m/sites/${s.id}/materials`} className={`wf-mtimeline-row ${s.challans.length ? "done" : "locked"}`}>
          <span className="wf-mtimeline-dot">
            <MIcon name="checklist" size={14} />
          </span>
          <span className="wf-mtimeline-body">
            <span className="wf-mtimeline-title">Extra Material</span>
            <span className="wf-mtimeline-meta">Ask for more of the quoted items</span>
          </span>
          <span className="wf-mtimeline-chev">
            <MIcon name="chevron" size={16} />
          </span>
        </Link>
        <Link href={`/m/sites/${s.id}/addons`} className={`wf-mtimeline-row ${s.addons.open ? "current" : s.addons.total ? "done" : "locked"}`}>
          <span className="wf-mtimeline-dot">
            <MIcon name="checklist" size={14} />
          </span>
          <span className="wf-mtimeline-body">
            <span className="wf-mtimeline-title">Add-on Work</span>
            <span className="wf-mtimeline-meta">
              {s.addons.open ? (
                <span className="wf-mtag">{`${s.addons.open} waiting for Sales' quotation`}</span>
              ) : s.addons.total ? (
                `${s.addons.total} marked`
              ) : (
                "Mark extra work the site needs"
              )}
            </span>
          </span>
          <span className="wf-mtimeline-chev">
            <MIcon name="chevron" size={16} />
          </span>
        </Link>
        <Link href={dsrHref(s.id)} className={`wf-mtimeline-row ${!s.dsr.available ? "locked" : dsrDue ? "current" : "done"}`}>
          <span className="wf-mtimeline-dot">
            <MIcon name={s.dsr.submitted_today ? "check" : "dsr"} size={14} />
          </span>
          <span className="wf-mtimeline-body">
            <span className="wf-mtimeline-title">Daily Site Report</span>
            <span className="wf-mtimeline-meta">
              {!s.dsr.available ? (
                "Opens once material reaches the site"
              ) : dsrDue ? (
                <span className="wf-mtag">{s.dsr.last_report_date ? `Today's DSR due · ${dsrStatusLabel(s.dsr)}` : "Today's DSR due"}</span>
              ) : noContractors ? (
                s.dsr.last_report_date ? (
                  `All contractors' work complete · ${dsrStatusLabel(s.dsr)}`
                ) : (
                  "No contractors on the site yet"
                )
              ) : (
                dsrStatusLabel(s.dsr)
              )}
            </span>
          </span>
          <span className="wf-mtimeline-chev">
            <MIcon name="chevron" size={16} />
          </span>
        </Link>
        <Link
          href={workProgressHref(s.id)}
          className={`wf-mtimeline-row ${
            progressStatus === WORK_PROGRESS_STATUS.APPROVED ? "done" : s.work_progress.can_request || progressStatus === WORK_PROGRESS_STATUS.PENDING ? "current" : "locked"
          }`}
        >
          <span className="wf-mtimeline-dot">
            <MIcon name={progressStatus === WORK_PROGRESS_STATUS.APPROVED ? "check" : "bolt"} size={14} />
          </span>
          <span className="wf-mtimeline-body">
            <span className="wf-mtimeline-title">50% Work Completed</span>
            <span className="wf-mtimeline-meta">
              {progressStatus === WORK_PROGRESS_STATUS.PENDING ? (
                <span className="wf-mtag">Pending for approval</span>
              ) : progressStatus === WORK_PROGRESS_STATUS.APPROVED ? (
                `Approved · ${formatDate(progress.decided_at)}`
              ) : progressStatus === WORK_PROGRESS_STATUS.REJECTED ? (
                "Rejected — you can report it again"
              ) : s.work_progress.can_request ? (
                "Mark it once half the work is done"
              ) : (
                s.work_progress.blocked_reason
              )}
            </span>
          </span>
          <span className="wf-mtimeline-chev">
            <MIcon name="chevron" size={16} />
          </span>
        </Link>
        <Link
          href={handoverHref(s.id)}
          className={`wf-mtimeline-row ${
            handedOver ? "done" : s.handover.can_request || handoverOpen(handoverStage) ? "current" : "locked"
          }`}
        >
          <span className="wf-mtimeline-dot">
            <MIcon name={handedOver ? "check" : "checklist"} size={14} />
          </span>
          <span className="wf-mtimeline-body">
            <span className="wf-mtimeline-title">Handover</span>
            <span className="wf-mtimeline-meta">
              {handoverOpen(handoverStage) ? (
                <span className="wf-mtag">{handover.stage_label}</span>
              ) : handedOver ? (
                `Handed over · ${formatDate(handover.handover_date)}`
              ) : handover ? (
                `${handover.stage_label} — correct it and send again`
              ) : s.handover.can_request ? (
                "Final measurements + signed letter"
              ) : (
                s.handover.blocked_reason
              )}
            </span>
          </span>
          <span className="wf-mtimeline-chev">
            <MIcon name="chevron" size={16} />
          </span>
        </Link>
      </div>

      {dsrList.length > 0 && (
        <>
          <MSectionTitle
            right={
              <Link href={dsrHref(s.id)} className="wf-msection-link">
                {dsrDue ? "+ Today's DSR" : "Open DSR"}
              </Link>
            }
          >
            {`Daily Site Reports (${reports.data.pagination.total})`}
          </MSectionTitle>
          <DsrDateList reports={dsrList} />
        </>
      )}

      <MSectionTitle>Site</MSectionTitle>
      <div className="wf-mlist">
        <div className="wf-mlist-row">
          <span className="wf-mlist-text">Operation Head</span>
          <span className="wf-mlist-step">{s.operation_head_name || "—"}</span>
        </div>
        <div className="wf-mlist-row">
          <span className="wf-mlist-text">Expected Start</span>
          <span className="wf-mlist-step">{formatDate(s.expected_start_date)}</span>
        </div>
        <div className="wf-mlist-row">
          <span className="wf-mlist-text">Branch</span>
          <span className="wf-mlist-step">{s.branch_name || "—"}</span>
        </div>
      </div>
    </div>
  );
}
