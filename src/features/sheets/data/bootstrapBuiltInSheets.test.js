// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../shared/lib/supabase", () => ({
  supabase: { rpc: vi.fn() },
}));

import { supabase } from "../../../shared/lib/supabase";
import {
  bootstrapBuiltInSheets,
  getBuiltInSheetOptions,
  loadBuiltInSheet,
} from "./bootstrapBuiltInSheets";

describe("bootstrapBuiltInSheets", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(supabase.rpc).mockResolvedValue({ error: null });
  });

  it("synchronizes complete canonical tracks after ensuring built-in copies", async () => {
    await expect(bootstrapBuiltInSheets("user-1")).resolves.toBe("dsa");

    expect(supabase.rpc).toHaveBeenNthCalledWith(
      1,
      "ensure_builtin_sheet_copies",
      expect.objectContaining({ requested_sheets: expect.any(Array) }),
    );
    expect(supabase.rpc).toHaveBeenNthCalledWith(
      2,
      "sync_builtin_sheet_data",
      expect.objectContaining({ requested_sheets: expect.any(Array) }),
    );
    const ensuredSheets = vi.mocked(supabase.rpc).mock.calls[0][1].requested_sheets;
    const synchronizedSheets = vi.mocked(supabase.rpc).mock.calls[1][1].requested_sheets;
    expect(synchronizedSheets).toEqual(ensuredSheets);
    const dsa = synchronizedSheets.find((sheet) => sheet.id === "dsa");
    const twoSum = dsa.sheet_data.steps
      .flatMap((step) => step.subsections)
      .flatMap((subsection) => subsection.problems)
      .find((problem) => problem.title === "Two Sum");
    expect(twoSum.links).toEqual([
      { type: "youtube", url: "https://youtu.be/UXDSeD9mN-k" },
      {
        type: "article",
        url: "https://takeuforward.org/blogs/data-structure-and-algorithm/two-sum",
      },
      { type: "leetcode", url: "https://leetcode.com/problems/two-sum/" },
      { type: "practice", url: "https://takeuforward.org/practice/dsa/two-sum" },
    ]);
  });

  it.each(["dsa", "backend"])("loads the built-in %s sheet directly", async (id) => {
    const sheet = await loadBuiltInSheet(id);

    expect(sheet.id).toBe(id);
    expect(sheet.sheet.steps.length).toBeGreaterThan(0);
  });

  it("registers DSA and Backend as the built-in sheet types", () => {
    expect(getBuiltInSheetOptions()).toEqual([
      { id: "dsa", title: "DSA" },
      { id: "backend", title: "Backend" },
    ]);
  });

  it("moves the ten advanced problems without changing their stable IDs or tags", async () => {
    const dsa = await loadBuiltInSheet("dsa");

    expect(dsa.sheet.steps.some((step) => step.id === "s18")).toBe(false);
    const strings = dsa.sheet.steps.find((step) => step.id === "s5");
    expect(strings.title).toBe("Strings");
    const hardProblems = strings.subsections.find(
      (subsection) => subsection.id === "s5-5.3",
    );
    expect(hardProblems.title).toBe("Hard Problems");
    expect(hardProblems.problems).toHaveLength(10);
    expect(hardProblems.problems.map((problem) => problem.id)).toEqual([
      "s18-18.1-p505",
      "s18-18.1-p506",
      "s18-18.1-p507",
      "s18-18.1-p508",
      "s18-18.1-p509",
      "s18-18.1-p510",
      "s18-18.1-p511",
      "s18-18.1-p512",
      "s18-18.1-p513",
      "s18-18.1-p514",
    ]);
    expect(hardProblems.problems.map((problem) => problem.difficulty)).toEqual([
      "Easy",
      "Medium",
      "Medium",
      "Hard",
      "Hard",
      "Easy",
      "Medium",
      "Hard",
      "Hard",
      "Medium",
    ]);
  });

  it.each(["dsa", "backend"])("uses a consistent metadata schema for %s", async (id) => {
    const sheet = await loadBuiltInSheet(id);
    const problems = sheet.sheet.steps.flatMap((step) =>
      step.subsections.flatMap((subsection) => subsection.problems),
    );
    expect(
      problems.every(
        (problem) =>
          JSON.stringify(Object.keys(problem).sort()) ===
          JSON.stringify(["difficulty", "id", "links", "title"]),
      ),
    ).toBe(true);
    expect(problems.every((problem) => /^.+-p\d+$/.test(problem.id))).toBe(true);
    expect(new Set(problems.map((problem) => problem.id)).size).toBe(problems.length);
    expect(
      problems.every((problem) => ["Easy", "Medium", "Hard"].includes(problem.difficulty)),
    ).toBe(true);
    expect(
      problems.every(
        (problem) =>
          Array.isArray(problem.links) &&
          problem.links.every((link) =>
            ["leetcode", "youtube", "practice", "article"].includes(link.type),
          ),
      ),
    ).toBe(true);
  });

  it("keeps all supplied DSA videos alongside existing LeetCode links", async () => {
    const dsa = await loadBuiltInSheet("dsa");
    const problems = dsa.sheet.steps.flatMap((step) =>
      step.subsections.flatMap((subsection) => subsection.problems),
    );

    expect(problems).toHaveLength(512);
    expect(
      problems.filter((problem) => problem.links.some((link) => link.type === "youtube")),
    ).toHaveLength(398);
    expect(
      problems.filter((problem) => problem.links.some((link) => link.type === "leetcode")),
    ).toHaveLength(302);
    expect(
      problems.filter((problem) => problem.links.some((link) => link.type === "practice")),
    ).toHaveLength(405);
    expect(
      problems.filter((problem) => problem.links.some((link) => link.type === "article")),
    ).toHaveLength(312);
    expect(problems.find((problem) => problem.title === "Two Sum").links).toEqual([
      { type: "youtube", url: "https://youtu.be/UXDSeD9mN-k" },
      {
        type: "article",
        url: "https://takeuforward.org/blogs/data-structure-and-algorithm/two-sum",
      },
      { type: "leetcode", url: "https://leetcode.com/problems/two-sum/" },
      { type: "practice", url: "https://takeuforward.org/practice/dsa/two-sum" },
    ]);
    expect(problems.some((problem) => problem.id === "s5-5.1-p136")).toBe(false);
    expect(problems.some((problem) => problem.id === "s5-5.2-p145")).toBe(false);
    expect(problems.some((problem) => problem.id === "s18-18.1-p505")).toBe(true);
    expect(problems.some((problem) => problem.id === "s18-18.1-p514")).toBe(true);
    expect(problems.find((problem) => problem.title === "Koko Eating Bananas").links).toContainEqual({
      type: "practice",
      url: "https://takeuforward.org/practice/dsa/koko-eating-bananas",
    });
    expect(
      problems.find((problem) => problem.title === "Shortest Path in Binary Matrix").links,
    ).not.toContainEqual(
      expect.objectContaining({ type: "practice" }),
    );
  });

  it("includes difficulty for every Backend topic and links all playlist videos", async () => {
    const backend = await loadBuiltInSheet("backend");
    const problems = backend.sheet.steps.flatMap((step) =>
      step.subsections.flatMap((subsection) => subsection.problems),
    );

    expect(problems).toHaveLength(153);
    expect(
      problems.every((problem) => ["Easy", "Medium", "Hard"].includes(problem.difficulty)),
    ).toBe(true);
    expect(
      problems.filter((problem) => problem.links.some((link) => link.type === "youtube")),
    ).toHaveLength(31);
    expect(
      problems.find((problem) => problem.title === "Roadmap for backend from first principles"),
    ).toMatchObject({
      links: [{ type: "youtube", url: "https://youtu.be/0Rwb4Xmlcwc" }],
      difficulty: "Easy",
    });
  });
});
