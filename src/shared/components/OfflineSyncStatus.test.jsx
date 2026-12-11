// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import OfflineSyncStatus from "./OfflineSyncStatus";

afterEach(cleanup);

describe("OfflineSyncStatus", () => {
  it("shows offline status in tooltip on hover", () => {
    render(
      <OfflineSyncStatus
        online={false}
        pendingCount={1}
        syncing={false}
        message=""
      />,
    );

    const button = screen.getByRole("button", { name: /connection status: offline/i });
    fireEvent.mouseEnter(button);

    expect(screen.getByRole("tooltip").textContent).toContain(
      "Offline. 1 change is saved here and will sync when you're back online.",
    );
  });

  it("shows pending sync details in tooltip on hover", () => {
    render(
      <OfflineSyncStatus
        online
        pendingCount={2}
        syncing={false}
        message=""
      />,
    );

    const statusButton = screen.getByRole("button", {
      name: "Connection status: 2 changes waiting to sync.",
    });
    fireEvent.mouseEnter(statusButton);

    expect(screen.getByRole("tooltip").textContent).toContain("2 changes waiting to sync.");
  });
});
