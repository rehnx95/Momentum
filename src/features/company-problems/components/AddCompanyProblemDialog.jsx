import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import Dropdown from "../../../shared/components/Dropdown";

const fieldClassName =
  "company-problem-form-input h-10 w-full rounded-lg border border-subtle bg-page px-3 text-sm text-text outline-none transition-colors focus:border-accent focus:outline-none";

export default function AddCompanyProblemDialog({
  companies,
  durations,
  initialCompany,
  initialDuration,
  saving,
  error,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState({
    title: "",
    leetcodeUrl: "",
    difficulty: "Medium",
    company: initialCompany || "",
    duration: initialDuration || "all",
  });
  const [formError, setFormError] = useState("");
  const titleRef = useRef(null);

  useEffect(() => {
    titleRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  const updateField = (event) => {
    const { name, value } = event.target;
    updateValue(name, value);
  };

  const updateValue = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const title = form.title.trim();
    let link;
    try {
      link = new URL(form.leetcodeUrl.trim());
    } catch {
      setFormError("Enter a valid LeetCode problem URL.");
      return;
    }
    const hostname = link.hostname.toLocaleLowerCase();
    const problemPath = link.pathname.match(/^\/problems\/([^/]+)(?:\/(?:description))?\/?$/i);
    if (!["leetcode.com", "www.leetcode.com"].includes(hostname) || !problemPath) {
      setFormError("Use a LeetCode problem URL, such as leetcode.com/problems/two-sum.");
      return;
    }
    link.protocol = "https:";
    link.hostname = "leetcode.com";
    link.pathname = `/problems/${problemPath[1]}/`;
    link.search = "";
    link.hash = "";
    if (!title || title.length > 200) {
      setFormError("Enter a problem title between 1 and 200 characters.");
      return;
    }
    if (!form.company || !form.duration) {
      setFormError("Choose a company and duration.");
      return;
    }

    const added = await onSubmit({
      title,
      leetcode_url: link.href,
      difficulty: form.difficulty,
      company: form.company,
      duration: form.duration,
    });
    if (added) onClose();
  };

  return (
    <div
      className="app-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="app-dialog company-problem-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="company-problem-dialog-title"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="company-problem-dialog-title">Add problem</h2>
            <p>Add a LeetCode problem to this company collection.</p>
          </div>
          <button
            type="button"
            className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-rowHover hover:text-text"
            onClick={onClose}
            disabled={saving}
            aria-label="Close add problem dialog"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <form className="company-problem-form" onSubmit={handleSubmit}>
          <label>
            <span>Title</span>
            <input
              ref={titleRef}
              className={fieldClassName}
              name="title"
              value={form.title}
              onChange={updateField}
              maxLength={200}
              required
            />
          </label>
          <label>
            <span>LeetCode URL</span>
            <input
              className={fieldClassName}
              type="url"
              name="leetcodeUrl"
              value={form.leetcodeUrl}
              onChange={updateField}
              placeholder="https://leetcode.com/problems/two-sum/"
              required
            />
          </label>
          <div className="company-problem-form-grid">
            <label>
              <span>Difficulty</span>
              <Dropdown
                ariaLabel="Difficulty"
                className="company-problem-form-dropdown"
                onChange={(value) => updateValue("difficulty", value)}
                options={["Easy", "Medium", "Hard"].map((difficulty) => ({
                  value: difficulty,
                  label: difficulty,
                }))}
                value={form.difficulty}
              />
            </label>
            <label>
              <span>Company</span>
              <Dropdown
                ariaLabel="Company"
                className="company-problem-form-dropdown"
                onChange={(value) => updateValue("company", value)}
                options={[
                  { value: "", label: "Select company" },
                  ...companies.map((company) => ({
                    value: company.id,
                    label: company.name,
                  })),
                ]}
                value={form.company}
              />
            </label>
            <label>
              <span>Duration</span>
              <Dropdown
                ariaLabel="Duration"
                className="company-problem-form-dropdown"
                onChange={(value) => updateValue("duration", value)}
                options={durations.map((duration) => ({
                  value: duration.id,
                  label: duration.label,
                }))}
                value={form.duration}
              />
            </label>
          </div>
          {(formError || error) && (
            <p className="company-problem-form-error" role="alert">
              {formError || error}
            </p>
          )}
          <div className="app-dialog-actions">
            <button type="button" className="app-dialog-cancel" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="app-dialog-confirm" disabled={saving}>
              {saving ? "Saving…" : "Add problem"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
