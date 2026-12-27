export function getTrackerProblemIdsBySlug(sheet) {
  const ids = {};
  for (const step of sheet?.steps || []) {
    for (const subsection of step.subsections || []) {
      for (const problem of subsection.problems || []) {
        const leetcodeUrl = (problem.links || []).find((link) => link.type === "leetcode")?.url;
        if (!leetcodeUrl) continue;
        try {
          const slug = new URL(leetcodeUrl).pathname
            .match(/^\/problems\/([^/]+)\/?$/i)?.[1]
            ?.toLowerCase();
          if (slug && !ids[slug]) ids[slug] = problem.id;
        } catch {
          continue;
        }
      }
    }
  }
  return ids;
}
