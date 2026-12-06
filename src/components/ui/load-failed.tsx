import { Component, type ReactNode } from "react";
import { Button } from "./button";

/* What a reader sees when part of a page could not be fetched, most often
   because the site was deployed again after they opened it. The page
   already tried one reload on its own (lib/chunk-reload.ts); this is the
   way to ask for another. */
export function LoadFailed({ className }: { className?: string }) {
  return (
    <div
      role="alert"
      className={`not-prose flex flex-col items-start gap-3 rounded-surface bg-bg-2 p-5 shadow-hairline corner-squircle ${className ?? ""}`}
    >
      <p className="text-sm text-fg-4">This part of the page didn't load.</p>
      <p className="text-sm text-fg-2">The site may have been updated since you opened it. Reloading fetches the latest version.</p>
      <Button size="sm" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </div>
  );
}

/* Catches a lazy page whose chunk failed (after its one automatic
   reload) and shows LoadFailed instead of an empty screen. */
export class LoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <LoadFailed /> : this.props.children;
  }
}
