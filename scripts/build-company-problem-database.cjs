const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const COMPANY_SOURCE_ROOT = path.join(ROOT, "source", "company-problems");
const COMPANY_DATA_ROOT = path.join(COMPANY_SOURCE_ROOT, "companies");
const BLOG_LINKS_CSV = path.join(COMPANY_SOURCE_ROOT, "blog-links.csv");
const LINKS_CSV = path.join(COMPANY_SOURCE_ROOT, "practice-links.csv");
const DSA_DATA = path.join(ROOT, "src", "features", "sheets", "data", "dsa.json");
const OUTPUT_FILE = path.join(
  ROOT,
  "src",
  "features",
  "company-problems",
  "data",
  "company-problems.json",
);
const SOURCE_SNAPSHOT = "2026-07-12";

const DURATIONS = [
  { id: "all", label: "All" },
  { id: "thirty-days", label: "30 days" },
  { id: "three-months", label: "3 months" },
  { id: "six-months", label: "6 months" },
  { id: "more-than-six-months", label: "More than 6 months" },
];

function parseCsv(filePath, fallbackHeaders = null) {
  const input = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (inQuotes) {
      if (character === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      inQuotes = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (inQuotes) {
    throw new Error(`Unclosed quoted field in ${filePath}`);
  }
  if (field || row.length > 0) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }

  const firstRow = rows[0];
  if (!firstRow?.length) {
    throw new Error(`CSV has no header row: ${filePath}`);
  }
  const hasHeader =
    !fallbackHeaders ||
    (firstRow.some((value) => value.trim().toLowerCase() === "title") &&
      firstRow.some((value) => value.trim().toLowerCase() === "url"));
  const headers = hasHeader ? firstRow : fallbackHeaders;
  const dataRows = hasHeader ? rows.slice(1) : rows;

  return dataRows
    .filter((values) => values.some((value) => value.trim()))
    .map((values, index) => {
      if (values.length !== headers.length) {
        throw new Error(
          `Expected ${headers.length} columns but found ${values.length} in ${filePath} row ${index + 2}`,
        );
      }
      return Object.fromEntries(
        headers.map((header, column) => [header.trim(), values[column].trim()]),
      );
    });
}

function normalizeTitle(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/^\s*\d+\s*(?:[.):-]\s*|\s+)/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function getLeetCodeSlug(url, filePath) {
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error(`Invalid LeetCode URL "${url}" in ${filePath}`);
  }
  if (parsedUrl.hostname !== "leetcode.com") {
    throw new Error(`Expected a leetcode.com URL, got "${url}" in ${filePath}`);
  }
  const match = parsedUrl.pathname.match(/^\/problems\/([^/]+)\/?$/i);
  if (!match) {
    throw new Error(`Could not find a LeetCode problem slug in "${url}" in ${filePath}`);
  }
  return decodeURIComponent(match[1]).toLowerCase();
}

function parsePercent(value, label, filePath) {
  const match = String(value).match(/^\s*(\d+(?:\.\d+)?|\.\d+)\s*%?\s*$/);
  if (!match) {
    throw new Error(`Invalid ${label} percentage "${value}" in ${filePath}`);
  }
  const percentage = Number(match[1]);
  if (percentage < 0 || percentage > 100) {
    throw new Error(`${label} percentage is outside 0-100 in ${filePath}: ${value}`);
  }
  return percentage;
}

function addToIndex(index, key, value) {
  const values = index.get(key) || [];
  values.push(value);
  index.set(key, values);
}

function getMetadataIndex() {
  const sheet = JSON.parse(fs.readFileSync(DSA_DATA, "utf8"));
  const bySlug = new Map();
  const byTitle = new Map();

  for (const step of sheet.steps || []) {
    for (const subsection of step.subsections || []) {
      for (const problem of subsection.problems || []) {
        const links = {};
        for (const link of problem.links || []) {
          if (["article", "youtube", "practice", "leetcode"].includes(link.type)) {
            links[link.type] = links[link.type] || link.url;
          }
        }
        const metadata = { id: problem.id, title: problem.title, links };
        const titleKey = normalizeTitle(problem.title);
        if (titleKey) addToIndex(byTitle, titleKey, metadata);
        if (links.leetcode) {
          const slug = getLeetCodeSlug(links.leetcode, DSA_DATA);
          addToIndex(bySlug, slug, metadata);
        }
      }
    }
  }

  return { bySlug, byTitle };
}

function chooseMetadata(problem, slug, metadataIndex) {
  const slugMatches = metadataIndex.bySlug.get(slug) || [];
  const exactMatches = slugMatches.filter(
    (metadata) => normalizeTitle(metadata.title) === normalizeTitle(problem.Title),
  );
  if (exactMatches.length) return exactMatches;

  const distinctTitles = new Set(slugMatches.map((metadata) => normalizeTitle(metadata.title)));
  if (distinctTitles.size === 1) return slugMatches;

  const titleMatches = metadataIndex.byTitle.get(normalizeTitle(problem.Title)) || [];
  return titleMatches.filter(
    (metadata) =>
      metadata.links.leetcode && getLeetCodeSlug(metadata.links.leetcode, DSA_DATA) === slug,
  );
}

function getPracticeUrl(problem, metadata, practiceByTitle) {
  const candidates = practiceByTitle.get(normalizeTitle(problem.Title)) || [];
  const distinctUrls = [...new Set(candidates.map((candidate) => candidate.url))];
  if (distinctUrls.length === 1) return distinctUrls[0];

  const metadataUrl = metadata.find((item) => item.links.practice)?.links.practice;
  if (metadataUrl && distinctUrls.includes(metadataUrl)) return metadataUrl;
  if (distinctUrls.length > 1) {
    const problemTitle = normalizeTitle(problem.Title);
    const scores = distinctUrls.map((url) => {
      const slug = normalizeTitle(path.posix.basename(new URL(url).pathname));
      const titleTokens = new Set(problemTitle.split(" "));
      const slugTokens = new Set(slug.split(" "));
      const sharedTokens = [...titleTokens].filter((token) => slugTokens.has(token)).length;
      return { url, score: sharedTokens / Math.max(titleTokens.size, slugTokens.size) };
    });
    scores.sort((first, second) => second.score - first.score);
    if (scores[0].score > scores[1].score) return scores[0].url;
  }

  return metadataUrl || null;
}

function getDisplayName(company) {
  return company
    .split("-")
    .map((word) => (word ? `${word[0].toUpperCase()}${word.slice(1)}` : word))
    .join(" ");
}

function buildDatabase() {
  if (!fs.existsSync(COMPANY_DATA_ROOT)) {
    throw new Error(`Company question folder not found: ${COMPANY_DATA_ROOT}`);
  }
  if (!fs.existsSync(LINKS_CSV)) {
    throw new Error(`Practice links file not found: ${LINKS_CSV}`);
  }

  const linksRows = parseCsv(LINKS_CSV, ["title", "url"]);
  const requiredLinkHeaders = ["title", "url"];
  const linkHeaders = new Set(Object.keys(linksRows[0] || {}));
  if (requiredLinkHeaders.some((header) => !linkHeaders.has(header))) {
    throw new Error(`Expected "title" and "url" columns in ${LINKS_CSV}`);
  }
  const practiceByTitle = new Map();
  for (const link of linksRows) {
    if (!link.title || !link.url) {
      throw new Error(`Practice link row is missing a title or URL in ${LINKS_CSV}`);
    }
    let url;
    try {
      url = new URL(link.url);
    } catch {
      throw new Error(`Invalid practice URL "${link.url}" in ${LINKS_CSV}`);
    }
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error(`Unsupported practice URL "${link.url}" in ${LINKS_CSV}`);
    }
    addToIndex(practiceByTitle, normalizeTitle(link.title), link);
  }

  const blogLinksByTitle = new Map();
  const blogRows = parseCsv(BLOG_LINKS_CSV, ["url"]);
  for (const blog of blogRows) {
    if (!blog.url) {
      throw new Error(`Blog link row is missing a URL in ${BLOG_LINKS_CSV}`);
    }
    let url;
    try {
      url = new URL(blog.url);
    } catch {
      throw new Error(`Invalid blog URL "${blog.url}" in ${BLOG_LINKS_CSV}`);
    }
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error(`Unsupported blog URL "${blog.url}" in ${BLOG_LINKS_CSV}`);
    }
    const pathSegments = url.pathname.split("/").filter(Boolean);
    if (!pathSegments.length) {
      throw new Error(`Blog URL has no article slug: "${blog.url}" in ${BLOG_LINKS_CSV}`);
    }
    const blogTitle = decodeURIComponent(pathSegments[pathSegments.length - 1]);
    addToIndex(blogLinksByTitle, normalizeTitle(blogTitle), blog.url);
  }

  const metadataIndex = getMetadataIndex();
  const companyDirectories = fs
    .readdirSync(COMPANY_DATA_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((company) =>
      fs.readdirSync(path.join(COMPANY_DATA_ROOT, company)).some((file) => file.endsWith(".csv")),
    )
    .sort((first, second) => first.localeCompare(second));
  const durationsById = new Map(DURATIONS.map((duration, index) => [duration.id, index]));
  const problemsById = new Map();
  const companyProblemPairs = new Set();
  let companyProblemDurationRecords = 0;
  const unresolvedAmbiguousPractice = new Set();

  for (const company of companyDirectories) {
    const companyDirectory = path.join(COMPANY_DATA_ROOT, company);
    const csvFiles = fs
      .readdirSync(companyDirectory)
      .filter((file) => file.endsWith(".csv"))
      .sort((first, second) => {
        const firstDuration = path.basename(first, ".csv");
        const secondDuration = path.basename(second, ".csv");
        return (
          (durationsById.get(firstDuration) ?? Number.MAX_SAFE_INTEGER) -
            (durationsById.get(secondDuration) ?? Number.MAX_SAFE_INTEGER) ||
          first.localeCompare(second)
        );
      });

    for (const file of csvFiles) {
      const duration = path.basename(file, ".csv");
      if (!durationsById.has(duration)) {
        throw new Error(`Unknown duration "${duration}" in ${path.join(companyDirectory, file)}`);
      }
      const filePath = path.join(companyDirectory, file);
      const rows = parseCsv(filePath);
      const requiredHeaders = ["ID", "URL", "Title", "Difficulty", "Frequency %"];
      const rowHeaders = new Set(Object.keys(rows[0] || {}));
      if (requiredHeaders.some((header) => !rowHeaders.has(header))) {
        throw new Error(
          `Unexpected CSV columns in ${filePath}; required: ${requiredHeaders.join(", ")}`,
        );
      }

      for (const row of rows) {
        if (!/^\d+$/.test(row.ID) || !row.Title || !row.Difficulty) {
          throw new Error(
            `Missing or invalid problem identity in ${filePath}: ${JSON.stringify(row)}`,
          );
        }
        const difficulty = row.Difficulty.trim();
        if (!["Easy", "Medium", "Hard"].includes(difficulty)) {
          throw new Error(`Unknown difficulty "${difficulty}" in ${filePath}`);
        }
        const slug = getLeetCodeSlug(row.URL, filePath);
        const metadata = chooseMetadata(row, slug, metadataIndex);
        const practiceUrl = getPracticeUrl(row, metadata, practiceByTitle);
        const titleKey = normalizeTitle(row.Title);
        const ambiguousPractice = practiceByTitle.get(titleKey) || [];
        if (new Set(ambiguousPractice.map((candidate) => candidate.url)).size > 1 && !practiceUrl) {
          unresolvedAmbiguousPractice.add(row.Title);
        }
        const leetcodeId = String(Number(row.ID));
        let problem = problemsById.get(leetcodeId);
        if (!problem) {
          problem = {
            id: leetcodeId,
            progress_id: metadata[0]?.id || `leetcode-${leetcodeId}`,
            title: row.Title,
            leetcode_url: row.URL,
            practice_url: practiceUrl,
            article_url: metadata.find((item) => item.links.article)?.links.article || null,
            youtube_url: metadata.find((item) => item.links.youtube)?.links.youtube || null,
            difficulty,
            companies: {},
          };
          problemsById.set(leetcodeId, problem);
        } else if (problem.difficulty !== difficulty) {
          throw new Error(
            `Conflicting difficulty for LeetCode problem ${leetcodeId} in ${filePath}`,
          );
        }
        problem.companies[company] = problem.companies[company] || {};
        if (problem.companies[company][duration]) {
          throw new Error(
            `Duplicate company problem record for ${company}, LeetCode ${leetcodeId}, and ${duration}`,
          );
        }
        problem.companies[company][duration] = {
          frequency: parsePercent(row["Frequency %"], "frequency", filePath),
        };
        companyProblemPairs.add(`${company}:lc-${leetcodeId}`);
        companyProblemDurationRecords += 1;
      }
    }
  }

  const problems = [...problemsById.values()];
  let blogLinksMatched = 0;
  for (const problem of problems) {
    const blogUrls = [...new Set(blogLinksByTitle.get(normalizeTitle(problem.title)) || [])];
    if (blogUrls.length === 1) {
      problem.article_url = blogUrls[0];
      blogLinksMatched += 1;
    }
  }
  problems.sort(
    (first, second) =>
      Number(first.id) - Number(second.id) || first.title.localeCompare(second.title),
  );

  const companies = companyDirectories.map((id) => ({ id, name: getDisplayName(id) }));
  const resourceCoverage = {
    practice: problems.filter((problem) => problem.practice_url).length,
    article: problems.filter((problem) => problem.article_url).length,
    youtube: problems.filter((problem) => problem.youtube_url).length,
  };
  return {
    schema_version: 3,
    source_snapshot: SOURCE_SNAPSHOT,
    summary: {
      companies: companies.length,
      problems: problems.length,
      company_problem_pairs: companyProblemPairs.size,
      company_problem_duration_records: companyProblemDurationRecords,
      blog_links_matched: blogLinksMatched,
      resource_coverage: resourceCoverage,
    },
    companies,
    durations: DURATIONS,
    problems,
    unresolved_ambiguous_practice_titles: [...unresolvedAmbiguousPractice].sort(),
  };
}

const database = buildDatabase();
fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
fs.writeFileSync(OUTPUT_FILE, `${JSON.stringify(database)}\n`);
console.log(
  `Built ${database.summary.problems.toLocaleString()} unique problems with ${database.summary.company_problem_duration_records.toLocaleString()} company/duration entries for ${database.summary.companies} companies at ${path.relative(ROOT, OUTPUT_FILE)}.`,
);
console.log(
  `Unique-problem resource coverage: ${JSON.stringify(database.summary.resource_coverage)}.`,
);
console.log(`Matched ${database.summary.blog_links_matched} blog links to company problems.`);
if (database.unresolved_ambiguous_practice_titles.length) {
  console.warn(
    `Practice links were ambiguous for: ${database.unresolved_ambiguous_practice_titles.join(", ")}`,
  );
}
