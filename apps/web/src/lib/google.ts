import type { ConfirmAction } from "@pwr-bldr/shared";
import { useEffect, useRef } from "react";

const CHANNEL = "pwr-google";

/** How a popup ended: nothing when it worked. */
export interface PopupResult {
  error?: string;
}

export function googleUrl(query: {
  purpose: "login" | "confirm";
  action?: ConfirmAction;
  returnTo: string;
  popup?: "1";
}): string {
  return `/api/auth/google?${new URLSearchParams(query)}`;
}

/** Said by the popup's last page. A channel, because Google's pages may cut the link to the opener. */
export function tellOpener(result: PopupResult) {
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(result);
  channel.close();
}

/** Opens Google beside the page, which stays mounted, and reports how that ended. */
export function useGooglePopup(onDone: (result: PopupResult) => void) {
  const channel = useRef<BroadcastChannel | null>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const stop = () => {
    channel.current?.close();
    channel.current = null;
  };
  useEffect(() => stop, []);

  return (url: string) => {
    stop();
    channel.current = new BroadcastChannel(CHANNEL);
    channel.current.onmessage = (event: MessageEvent<PopupResult>) => {
      stop();
      done.current(event.data);
    };
    window.open(url, "pwr-google", "popup,width=480,height=640");
  };
}
