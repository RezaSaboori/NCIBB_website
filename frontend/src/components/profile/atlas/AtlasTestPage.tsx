import { useState, type FormEvent } from "react";

import { GlassButton } from "@/components/ui/GlassButton";
import { GlassCard } from "@/components/ui/GlassCard";
import "@/components/ui/inputs.css";

import { useAccountQuery } from "../shared/useAccountQuery";
import atlasFrameStyles from "./atlasFrame.css?inline";
import { getAtlasTestSession, openAtlasTestSession } from "./atlasApi";
import "./atlasTestPage.css";

export default function AtlasTestPage() {
  const session = useAccountQuery(getAtlasTestSession);
  const [unlockedUrl, setUnlockedUrl] = useState<string>();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const url = unlockedUrl ?? session.data;

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const passkey = String(new FormData(event.currentTarget).get("passkey"));
    setSubmitting(true);
    setError("");
    try {
      setUnlockedUrl(await openAtlasTestSession(passkey));
    } catch (error) {
      setError(error instanceof Error && !(error instanceof TypeError)
        ? error.message
        : "ATLAS is temporarily unavailable.");
    } finally {
      setSubmitting(false);
    }
  }

  if (url) {
    return (
      <iframe
        className="atlas-test-frame"
        src={url}
        title="OHDSI ATLAS"
        sandbox="allow-same-origin allow-scripts allow-forms allow-downloads allow-modals"
        onLoad={({ currentTarget }) => {
          const atlasDocument = currentTarget.contentDocument;
          if (!atlasDocument?.head) return;
          const style = atlasDocument.createElement("style");

          style.textContent = atlasFrameStyles;
          atlasDocument.head.append(style);
        }}
      />
    );
  }

  return (
    <main className="atlas-test-page page-content" lang="en" dir="ltr">
      <GlassCard variant="container_compact_6xl" heading={<h1>ATLAS Test</h1>}>
        <form className="atlas-test-form" onSubmit={unlock}>
          <label htmlFor="atlas-passkey">Passkey</label>
          <div className="ui-input-shell">
            <input className="ui-input-field" id="atlas-passkey" name="passkey" type="password" autoComplete="off" required />
          </div>
          {error && <p role="alert">{error}</p>}
          <GlassButton type="submit" color="primary" emphasis="primary" isLoading={submitting} isDisabled={session.loading}>
            Open ATLAS
          </GlassButton>
        </form>
      </GlassCard>
    </main>
  );
}
