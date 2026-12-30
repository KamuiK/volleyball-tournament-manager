import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import type { ActionResult } from "@/src/tournament/setup";

/** Runs one save at a time and reports a failure, or null when a new attempt starts. */
export function useSave(unconfirmedMessage: string, onSaved: (notice?: string) => void, setFailure: (message: string | null) => void) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const inFlightRef = useRef(false);
  function save(action: () => Promise<ActionResult>) {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setFailure(null);
    startTransition(async () => {
      try {
        const result = await action();
        startTransition(() => {
          if (result.ok) onSaved(result.notice);
          else {
            setFailure(result.message);
            // A rejected change usually means this page is out of date. Successful actions revalidate it themselves.
            router.refresh();
          }
        });
      } catch {
        startTransition(() => setFailure(unconfirmedMessage));
      } finally {
        inFlightRef.current = false;
      }
    });
  }
  return { pending, save };
}
