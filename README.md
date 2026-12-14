# Resume Bro — Canvas (Phase 8: real-file fixes, dark mode, PDF download)

A Figma-style resume editor. The resume is a tree of elements on an A4 page; **sections** (frames) stack
their children in a column or row, and text height is measured from its content, so growing text pushes
everything below it down.

    npm install
    npm run dev        # http://localhost:5173

- Drag an element into a section or between items to reorder; drag it out to set it free.
- Drag a section near the top/bottom edge of another section to reorder it beside that section.
- Grab a section by its name tag. Select a section, then Add, to put new items inside it.
- Wrap in section / Ungroup, Column or Row, Gap, Padding and Fill in the right panel.
- Ctrl+Z / Ctrl+Shift+Z undo-redo · Ctrl+D duplicate · Delete remove · arrows nudge (inside a section: reorder).
- Autosaves to the browser; Backup / Import as JSON; Export PDF uses the print dialog (A4, margins: none).

**Multi-page:** content that runs past the A4 page continues on page 2, 3... Lines and headings never get cut across a page
break (a heading moves to the next page together with its first line). Page separators show in the editor and Export PDF prints every page.

**Import PDF / Word** (top bar): reads a text-based PDF in the browser (pdf.js), detects one or two columns, groups lines into
headings / paragraphs / bullet lists, and rebuilds them as nested auto-layout sections. A review dialog shows what was
found (unrecognised headings are flagged "Review"; nothing before the first heading is dropped). Import is undoable.
**Dark mode:** the Dark/Light button (top bar) switches the editor chrome; it follows your system setting on first visit and
remembers your choice. The resume page itself always stays white (it is paper), and print/PDF are unaffected.

**Download PDF** makes a PDF with real, selectable text (good for applicant tracking systems) without the print dialog,
using the standard PDF fonts (Helvetica / Times). Colours, columns and multi-page layouts are kept. Characters outside Western
European text are replaced with "?" and you are told; **Print** uses the browser dialog and keeps full Unicode.

**Starter templates (7):** Blank, Classic, Modern two-column, Compact, Minimal, Sidebar left, Example. A first-time visitor picks one, or imports a file.
 a first-time visitor picks Blank, Classic (one column, ATS-safe), Modern two-column, Compact or an
Example resume, or imports a file. The same picker opens from **New** (replacing the page; Ctrl+Z undoes it). Templates are
the same sections the score reads, with placeholder text that says what to write. See src/templates.js.

**Live ATS score** (right panel, Score tab; pill in the top bar): the prototype's scoring engine (src/engine.js) now reads the
canvas. src/extract.js converts sections (Header, Summary, Experience, Projects, Skills, Education, Certifications) into resume
data, so it scores resumes you build, edit or import. Shows a 6-part breakdown, ranked suggestions, a Bullet Doctor (click a
weak bullet to select it on the page), in-demand skills (click to add), best-fit roles, and a target-role selector.

**Tailor to job** (top bar): paste a job description to see keyword match, the skills it asks for (click a missing one to add
it to your Skills section, creating the section if needed) and a summary built only from facts already in your resume
(Use this summary replaces the Summary on the page, or creates a Summary section). All edits are undoable.
Demand percentages are curated estimates, and the ATS score is a heuristic, not any employer's real ATS.

**Scanned resumes and images:** a PDF with no text layer, or a PNG/JPG/WebP photo or screenshot of a resume, is read with OCR
(Tesseract.js, English). It runs fully in the browser and offline: `npm install` copies the engine and English data into
`public/ocr` (see scripts/copy-ocr.mjs). Recognised lines go through the same column / section / bullet pipeline; bold is
estimated from ink density and mis-read bullet dots are repaired. The review dialog warns you to proofread OCR text.

Reads up to 6 PDF pages (later pages continue the columns), and .docx files via mammoth (tables are flattened into one column).
Limits: English only, OCR accuracy depends on scan quality, colours and exact fonts are not carried over.

Files: src/pdfImport.js (import pipeline), src/layout.js (auto-layout engine), src/App.jsx (editor), src/sample.js (starter resume), src/styles.css.
Files also: src/docxImport.js, src/ocr.js, src/engine.js, src/extract.js, src/ScorePanel.jsx, src/Tailor.jsx.
Next: multi-language OCR, more template styles, optional accounts/sync.

## Deploy (it is a static site: no server, no database)

    npm install        # also copies the OCR engine + English data into public/ocr
    npm run build      # creates dist/ — upload this folder anywhere

The build uses relative paths, so the same `dist/` works at a site root or inside a sub-folder.

- **Netlify:** New site from Git, then it reads netlify.toml (build `npm run build`, publish `dist`). Or drag the `dist` folder
  onto app.netlify.com/drop (run `npm run build` locally first).
- **GitHub Pages:** push to GitHub, then Settings, Pages, Source: "GitHub Actions". `.github/workflows/deploy.yml` builds and
  publishes on every push to `main`.
- **Cloudflare Pages / Vercel:** connect the repo; build command `npm run build`, output directory `dist`.
- **Any static host:** upload the contents of `dist/`.

Privacy: nothing is ever uploaded. Resumes, PDFs, Word files and OCR all stay in the visitor's browser (saved in its local
storage), so use **Backup** to keep a copy. The OCR data (about 12 MB) only downloads when someone imports a scan, then is cached.
To force absolute paths: `BASE_PATH=/resume-bro/ npm run build`.

## Notes from testing on real resumes
Tested on a text PDF and a Word file that were not generated by this project. Fixes that came out of it: a job entry written as
"Role" then "Company | place | dates" is read as one entry; education lines with pipes are split correctly; contact lines
(including labelled ones like "Phone: ... | Email: ...") count as the header; skills written as "Label: a, b" bullets are cleaned;
imported type size is normalised; the score follows a role your summary names (e.g. "aspiring Machine Learning Engineer");
and resumes outside the five software roles get an honest "no target role" review instead of a Frontend one.
