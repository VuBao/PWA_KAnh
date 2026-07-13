type ShareCapableNavigator = Navigator & {
  canShare?: (data: ShareData) => boolean;
};

export type ShareJobLinkResult = "shared" | "copied" | "opened" | "cancelled";

export async function shareJobLink(url: string): Promise<ShareJobLinkResult> {
  const nav = navigator as ShareCapableNavigator;

  if (typeof nav.share === "function") {
    try {
      if (!nav.canShare || nav.canShare({ url })) {
        await nav.share({ url });
        return "shared";
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "cancelled";
      }
    }
  }

  try {
    await nav.clipboard.writeText(url);
    return "copied";
  } catch {
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    if (!opened) window.location.assign(url);
    return "opened";
  }
}
