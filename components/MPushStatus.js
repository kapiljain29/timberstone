"use client";

// Supervisor app (Profile): whether notifications reach this phone, with
// the next step — Turn On (from a tap), or what to do when it can't. Always
// there, unlike the banner (PushPrompt), which hides after "Not now".

import { MIcon } from "@/components/MobileUI";
import { useEnablePush } from "@/components/PushPrompt";
import { usePlatform, useStandalone } from "@/lib/install";
import { PUSH_API, usePushPermission } from "@/lib/push";
import { useApiData } from "@/lib/useApi";

export default function MPushStatus() {
  const config = useApiData(PUSH_API.config, {});
  const permission = usePushPermission();
  const platform = usePlatform();
  const standalone = useStandalone();
  const { enable, busy } = useEnablePush();

  if (!config.data || !permission || !platform) return null;

  // [text, action?] for this phone.
  let state;
  if (!config.data.enabled) state = ["Turned off for everyone in Site Settings — ask your admin."];
  else if (platform === "ios" && !standalone) state = ["On iPhone, open the app from your Home Screen (Add to Home Screen) to turn them on."];
  else if (permission === "unsupported") state = ["This browser can't receive notifications. Use Chrome, or the installed app."];
  else if (permission === "granted") state = ["On — alerts reach this phone even when the app is closed."];
  else if (permission === "denied") state = ["Blocked. Allow notifications for this app in your phone's settings, then reopen it."];
  else state = ["Off — turn them on to get alerts when the app is closed.", true];

  return (
    <div className="wf-mlist">
      <div className="wf-mlist-row">
        <span className="wf-mlist-icon">
          <MIcon name="bell" size={18} />
        </span>
        <span className="wf-mlist-text">
          <strong>Notifications</strong>
          <span className="wf-mhint" style={{ display: "block" }}>
            {state[0]}
          </span>
        </span>
        {permission === "granted" && config.data.enabled && <span className="wf-mfull">On</span>}
        {state[1] && (
          <button type="button" className="wf-btn primary" onClick={enable} disabled={busy}>
            {busy ? "Turning On…" : "Turn On"}
          </button>
        )}
      </div>
    </div>
  );
}
