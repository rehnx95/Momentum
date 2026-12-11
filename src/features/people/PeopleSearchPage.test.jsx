// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PeopleSearchPage from "./PeopleSearchPage";

vi.mock("../../shared/components/AppHeader", () => ({
  default: () => <header />,
}));

afterEach(cleanup);

describe("PeopleSearchPage guest access", () => {
  it("prompts visitors to authenticate before searching", () => {
    const onRequestAccount = vi.fn();
    render(
      <PeopleSearchPage
        context={{ headerProps: {} }}
        query=""
        onQueryChange={vi.fn()}
        results={[]}
        loading={false}
        error=""
        onSelectProfile={vi.fn()}
        requiresAccount
        onRequestAccount={onRequestAccount}
      />,
    );

    const search = screen.getByRole("textbox", { name: "Search by username" });
    expect(search.readOnly).toBe(true);
    fireEvent.click(search);

    expect(onRequestAccount).toHaveBeenCalledWith("search public profiles");
    expect(
      screen.getByText("Sign in or create an account to search public profiles."),
    ).toBeTruthy();
  });
});
