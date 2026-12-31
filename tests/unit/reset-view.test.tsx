import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { refresh, reset } = vi.hoisted(() => ({ refresh: vi.fn(), reset: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/organizer/actions", () => ({ resetTournamentAction: reset }));
vi.mock("@/app/login/actions", () => ({ signOutOrganizer: vi.fn() }));

import { ResetView } from "@/app/organizer/reset/view";

const summary = { id: "tournament", name: "Current Tournament", currentStage: "finalized" as const, teams: 12, courts: 1, matches: 33, results: 1 };
const button = (name: string) => screen.getByRole("button", { name });
const dialog = () => within(screen.getByRole("dialog"));

describe("reset page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { if (this.open) { this.open = false; this.dispatchEvent(new Event("close")); } };
  });
  afterEach(cleanup);

  it("names what is lost, starts on Cancel, and changes nothing when cancelled", () => {
    render(<ResetView summary={summary} />);
    fireEvent.click(button("Reset everything"));
    expect(screen.getByRole("dialog", { name: "Reset everything?" })).toHaveTextContent("This deletes 12 teams, 33 matches, 1 saved result and 1 court. It cannot be undone.");
    expect(dialog().getByRole("button", { name: "Cancel" })).toHaveFocus();
    fireEvent.click(dialog().getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(reset).not.toHaveBeenCalled();
  });

  it("resets once and keeps the outcome visible after the tournament is gone", async () => {
    let finish!: (result: { ok: true }) => void;
    reset.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { rerender } = render(<ResetView summary={summary} />);
    fireEvent.click(button("Reset everything"));
    fireEvent.click(dialog().getByRole("button", { name: "Reset everything" }));
    const busy = await dialog().findByRole("button", { name: "Resetting…" });
    expect(busy).toBeDisabled();
    fireEvent.click(busy);
    finish({ ok: true });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(reset).toHaveBeenCalledExactlyOnceWith("everything", "tournament", true);
    rerender(<ResetView summary={null} />);
    expect(screen.getByText("Everything was reset. Create a new tournament to begin.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No current tournament" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Reset/ })).not.toBeInTheDocument();
  });

  it("shows a failure on the page when the dialog was closed while saving", async () => {
    let finish!: (result: { ok: false; message: string }) => void;
    reset.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    render(<ResetView summary={summary} />);
    fireEvent.click(button("Reset teams"));
    fireEvent.click(dialog().getByRole("button", { name: "Reset teams" }));
    await dialog().findByRole("button", { name: "Resetting…" });
    screen.getByRole<HTMLDialogElement>("dialog").close();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    finish({ ok: false, message: "Nothing was reset." });
    expect(await screen.findByRole("alert")).toHaveTextContent("Nothing was reset.");
  });

  it("keeps the dialog open with the reason when the reset fails", async () => {
    reset.mockResolvedValueOnce({ ok: false, message: "Nothing was reset." });
    render(<ResetView summary={summary} />);
    fireEvent.click(button("Reset groups"));
    fireEvent.click(dialog().getByRole("button", { name: "Reset groups" }));
    expect(await dialog().findByRole("alert")).toHaveTextContent("Nothing was reset.");
    expect(screen.queryByText(/Groups were reset/)).not.toBeInTheDocument();
    await waitFor(() => expect(dialog().getByRole("button", { name: "Cancel" })).toHaveFocus());

    reset.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(dialog().getByRole("button", { name: "Reset groups" }));
    await waitFor(() => expect(dialog().getByRole("alert")).toHaveTextContent("Could not confirm that the reset was carried out."));
  });
});
