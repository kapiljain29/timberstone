"use client";

// A lead's assignees (its sales team) as a list. With Leads → Assign each
// one has Remove (confirmed) → POST /leads/remove-assignee: their
// assignment ends, the lead leaves their call queue, the assignment history
// records it and they are notified. Used in the lead page's Assigned To box
// and on the site page (the site's lead).

import { useConfirm } from "@/components/ConfirmDialog";
import { formatDate } from "@/lib/format";
import { useCan } from "@/lib/roles";
import { ALL_BRANCHES, LEAD_API } from "@/lib/team";
import { useSubmit } from "@/lib/useApi";

/**
 * leadId     — the lead.
 * assignees  — [{ id, name, assigned_at? }].
 * emptyLabel — shown when there are none.
 * onRemoved  — reloads the caller's data after a removal.
 */
export default function LeadAssignees({ leadId, assignees, emptyLabel, onRemoved }) {
  const can = useCan();
  const remove = useSubmit({ fieldErrorsInToast: true });
  const [confirm, confirmDialog] = useConfirm();
  const canRemove = can("leads.assign");

  async function handleRemove(person) {
    if (
      !(await confirm({
        title: `Remove ${person.name} from this lead?`,
        message: `${person.name} is no longer assigned to this lead and it leaves their call queue. They are notified, and the assignment history keeps the record. You can assign them again later.`,
        confirmLabel: "Remove",
      }))
    ) {
      return;
    }
    const done = await remove.post(LEAD_API.removeAssignee, { id: leadId, user_id: person.id }, { branchId: ALL_BRANCHES });
    if (done) onRemoved();
  }

  return (
    <>
      <ul className="wf-list">
        {assignees.length ? (
          assignees.map((a) => (
            <li key={a.id}>
              <span>
                <strong>{a.name}</strong>
                {a.assigned_at && <span className="wf-list-muted"> · since {formatDate(a.assigned_at)}</span>}
              </span>
              {canRemove && (
                <button type="button" className="wf-link-btn" onClick={() => handleRemove(a)} disabled={remove.submitting}>
                  Remove
                </button>
              )}
            </li>
          ))
        ) : (
          <li className="wf-list-muted">{emptyLabel}</li>
        )}
      </ul>
      {confirmDialog}
    </>
  );
}
