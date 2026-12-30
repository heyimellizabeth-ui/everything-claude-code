---
name: office-documents
description: Call the separately installed document skills only for docx, pdf, pptx, and xlsx files. Leave frontend-design, webapp-testing, and skill-creator to the ECC and studio-kit surfaces that already own those jobs.
origin: ECC
---

# Office Documents

The sibling document skills (`docx`, `pdf`, `pptx`, `xlsx`) handle Office and PDF files. This wrapper only routes to those four. It does not copy their trees, scripts, or templates into ECC `skills/`.

Install the document-skills plugin from its own source when you need it. Then load the matching skill for the file you will create or edit.

## When to Use

Call a document skill only when the artifact is one of these types:

| File | Call |
|---|---|
| Word document | `docx` |
| PDF | `pdf` |
| PowerPoint deck | `pptx` |
| Excel workbook | `xlsx` |

Use them to create, edit, extract, or convert those files. Keep the output in the requested format.

## When Not to Use

Do not call this wrapper, and do not pull in the rest of that sibling skill set, when:

- The task is a website, app screen, or HTML slide deck — use the design lane or `frontend-slides`
- The task is browser QA — use `browser-qa` or `agent-browser`
- The task is creating an ECC skill — use the ECC skill-development docs
- The file is Markdown, CSV, or another format ECC already handles
- A commercial conversion API is optional and the user did not ask for it — `nutrient-document-processing` stays a separate paid path

From that sibling repo, take only `docx`, `pdf`, `pptx`, and `xlsx`. Leave `frontend-design`, `webapp-testing`, and `skill-creator` uninstalled for this workflow.

## Related Skills

- `frontend-slides` — HTML presentation decks
- `article-writing` — long-form Markdown and prose
- `nutrient-document-processing` — optional Nutrient API conversion
