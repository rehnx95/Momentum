// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TrackerControls from "./TrackerControls";

afterEach(cleanup);

describe("TrackerControls", () => {
  it("shows an eye icon that matches the skipped-problem visibility action", () => {
    const setHideSkipped = vi.fn();
    const props = {
      activeFilter: "all",
      chipActive: () => "",
      collapseAll: vi.fn(),
      expandAll: vi.fn(),
      hideSkipped: false,
      setActiveFilter: vi.fn(),
      setHideSkipped,
    };
    const { rerender } = render(<TrackerControls {...props} />);
    const hideButton = screen.getByRole("button", { name: "Hide skipped problems" });

    expect(hideButton.querySelector("svg.lucide-eye-off")).toBeTruthy();
    fireEvent.click(hideButton);
    expect(setHideSkipped.mock.calls[0][0](false)).toBe(true);

    rerender(<TrackerControls {...props} hideSkipped />);
    const showButton = screen.getByRole("button", { name: "Show skipped problems" });
    expect(showButton.querySelector("svg.lucide-eye")).toBeTruthy();
  });

  it("shows an accessible random-question icon only when enabled", () => {
    const suggestRandomQuestion = vi.fn();
    const clearRandomQuestion = vi.fn();
    const props = {
      activeFilter: "all",
      chipActive: () => "",
      collapseAll: vi.fn(),
      expandAll: vi.fn(),
      hideSkipped: false,
      randomQuestionActive: false,
      randomQuestionAvailable: true,
      setActiveFilter: vi.fn(),
      setHideSkipped: vi.fn(),
      showRandomQuestion: true,
      suggestRandomQuestion,
      clearRandomQuestion,
    };
    const { rerender } = render(<TrackerControls {...props} />);
    const randomButton = screen.getByRole("button", { name: "Pick random" });

    expect(randomButton.querySelector("svg.lucide-shuffle")).toBeTruthy();
    expect(
      Array.from(document.querySelectorAll('[role="tooltip"]')).map(
        (tooltip) => tooltip.textContent,
      ),
    ).toContain("Pick random");
    expect(
      randomButton.compareDocumentPosition(screen.getByRole("button", { name: "Expand all" })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(randomButton);
    expect(suggestRandomQuestion).toHaveBeenCalledOnce();

    rerender(
      <TrackerControls
        {...props}
        randomQuestionActive
        randomQuestionAvailable
        showRandomQuestion
      />,
    );
    expect(randomButton.querySelector("svg.lucide-shuffle")).toBeTruthy();
    fireEvent.click(randomButton);
    expect(suggestRandomQuestion).toHaveBeenCalledTimes(2);
    const exitButton = screen.getByRole("button", { name: "Clear pick random" });
    expect(exitButton.parentElement.parentElement.className).toContain(
      "absolute -right-1 -top-1.5",
    );
    expect(exitButton.className).toContain("h-3.5 w-3.5");
    expect(exitButton.className).toContain("bg-rowHover");
    expect(exitButton.querySelector("svg").getAttribute("width")).toBe("9");
    expect(
      Array.from(document.querySelectorAll('[role="tooltip"]')).map(
        (tooltip) => tooltip.textContent,
      ),
    ).toContain("Clear pick random");
    fireEvent.click(exitButton);
    expect(clearRandomQuestion).toHaveBeenCalledOnce();

    rerender(<TrackerControls {...props} showRandomQuestion={false} />);
    expect(screen.queryByRole("button", { name: "Pick random" })).toBeNull();
  });
});
