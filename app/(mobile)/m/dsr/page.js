"use client";

import Link from "next/link";
import { LoadError } from "@/components/ui";
import { MEmpty, MIcon } from "@/components/MobileUI";
import { DSR_API, dsrHref, dsrStatusLabel } from "@/lib/dsr";
import { ALL_BRANCHES } from "@/lib/team";
import { useApiData } from "@/lib/useApi";

// The DSR page (Supervisor app): the supervisor's sites that have received
// material (POST /api/mobile/sites/dsr/sites, every branch they work in),
// each with whether today's report is in. Tapping one opens its Add DSR
// form and earlier reports.
export default function MobileDsrPage() {
  const list = useApiData(DSR_API.sites, { page: 1, limit: 100 }, { branchId: ALL_BRANCHES });
  const sites = list.data?.items || [];

  return (
    <div>
      <h1 className="wf-mtitle">Daily Supervision Report</h1>
      <p className="wf-msub">Pick a site to submit today&apos;s DSR, one entry per contractor.</p>

      <LoadError error={list.error} onRetry={list.reload} />
      {!list.data && !list.error && <div className="wf-empty">Loading…</div>}
      {list.data && sites.length === 0 && (
        <MEmpty icon="dsr" title="No sites for DSR yet" sub="A site shows here once you confirm its first material delivery." />
      )}

      {sites.map((site) => {
        const done = site.dsr.submitted_today;
        return (
          <Link key={site.id} href={dsrHref(site.id)} className="wf-mdsr">
            <span className={`wf-mdsr-icon${done ? " done" : ""}`}>
              <MIcon name={done ? "check" : "dsr"} />
            </span>
            <span className="wf-mdsr-body">
              <span className="wf-mdsr-title">{site.site_name}</span>
              <span className="wf-mdsr-sub">{[site.site_code, site.lead?.full_name].filter(Boolean).join(" · ")}</span>
              <span className="wf-mdsr-sub">{dsrStatusLabel(site.dsr)}</span>
            </span>
            {done ? (
              <span className="wf-mproj-chev">
                <MIcon name="chevron" size={16} />
              </span>
            ) : (
              <span className="wf-mdsr-add">+ Add</span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
