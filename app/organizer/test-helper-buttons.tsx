"use client";

import { useState } from "react";
import { Button, InlineMessage } from "@/app/organizer/setup-ui";
import { fillOpenResultsAction, fillSetupAction } from "@/app/organizer/test-actions";
import { useSave } from "@/app/organizer/use-save";
import type { ActionResult } from "@/src/tournament/setup";
import styles from "./test-helpers.module.css";

const helpers: Record<"setup" | "results", { text: string; buttons: { label: string; action: () => Promise<ActionResult> }[] }> = {
  setup: {
    text: "Adds missing teams, groups, and three courts. Existing entries stay.",
    buttons: ([10, 11, 12] as const).map((count) => ({ label: `Fill to ${count} teams`, action: () => fillSetupAction(count) }))
  },
  results: {
    text: "Saves a random valid result for every open match of this stage.",
    buttons: [{ label: "Fill open results", action: fillOpenResultsAction }]
  }
};

export default function TestHelperButtons({ kind }: { kind: keyof typeof helpers }) {
  const [failure, setFailure] = useState<string | null>(null);
  const { pending, save } = useSave("Could not confirm that the test data was saved. Reload before trying again.", () => {}, setFailure);
  return <section className={styles.helpers} aria-label="Test helpers">
    <p><strong>Test helpers (not on the real site)</strong> {helpers[kind].text}</p>
    <div>{helpers[kind].buttons.map(({ label, action }) => <Button key={label} type="button" disabled={pending} onClick={() => save(action)}>{label}</Button>)}</div>
    {pending && <p role="status">Saving…</p>}
    {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
  </section>;
}
