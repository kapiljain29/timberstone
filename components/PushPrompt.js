"use client";

import { useState } from "react";
import { toast } from "@/components/Toast";
import { MIcon } from "@/components/MobileUI";
import { usePlatform, useStandalone } from "@/lib/install";
import { PUSH_API, enablePush, usePushPermission } from "@/lib/push";
import { useApiData } from "@/lib/useApi";

// Banner for signed-in API users — in the web panel (AppShell) and the
// Supervisor app (PhoneShell): "Turn on notifications" while this browser
// hasn't been asked yet — the permission
// prompt must come from a click. Not shown on iPhone outside the installed
// app (push only works there; the install bar, components/InstallBar.js,
// covers that), when push is off in Site Settings, once answered, or for
// two weeks after "Not now" (kept per browser).

const DISMISS_KEY = "ts_push_prompt_dismissed_at";
const DISMISS_MS = 14 * 24 * 60 * 60 * 1000;

function dismissedRecently() {
  try {
    const at = Number(window.localStorage.getItem(DISMISS_KEY));
    return Boolean(at) && Date.now() - at < DISMISS_MS;
  } catch {
    return false;
  }
}

function rememberDismissed() {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Storage blocked — the banner just comes back next visit.
  }
}

/**
 * Turns push on for this device from a click, with the outcome as a toast.
 * { enable, busy } — shared by the banner and the app's Profile row.
 */
export function useEnablePush() {
  const [busy, setBusy] = useState(false);
  async function enable() {
    setBusy(true);
    try {
      const result = await enablePush();
      if (result === "granted") toast.success("Notifications are on for this device.");
      else if (result === "denied") toast.error("Notifications are blocked. Allow them for this app in your phone's or browser's settings.");
      else if (result === "off") toast.error("Push notifications are turned off in Site Settings.");
      return result;
    } catch (err) {
      toast.error(err?.message || "Couldn't turn on notifications. Please try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { enable, busy };
}

export default function PushPrompt() {
  const config = useApiData(PUSH_API.config, {});
  const permission = usePushPermission();
  const platform = usePlatform();
  const standalone = useStandalone();
  const [hidden, setHidden] = useState(() => typeof window !== "undefined" && dismissedRecently());
  const { enable, busy } = useEnablePush();

  if (hidden || !config.data?.enabled || !permission || !platform) return null;
  if (permission !== "default" || (platform === "ios" && !standalone)) return null;

  function dismiss() {
    rememberDismissed();
    setHidden(true);
  }


  return (
    <div className="wf-push-prompt" role="region" aria-label="Notifications">
      <span className="wf-push-prompt-icon">
        <MIcon name="bell" size={20} />
      </span>
      <div className="wf-push-prompt-body">
        <b>Turn on notifications</b>
        <span>Get alerts on this device for your work — even when the app is closed.</span>
      </div>
      <div className="wf-push-prompt-actions">
        <button type="button" className="wf-btn ghost" onClick={dismiss} disabled={busy}>
          Not now
        </button>
        <button type="button" className="wf-btn primary" onClick={enable} disabled={busy}>
          {busy ? "Turning On…" : "Turn On Notifications"}
        </button>
      </div>
    </div>
  );
}
