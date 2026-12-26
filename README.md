# CVora — Professional Resume Studio

**Create Your Future. One Resume at a Time.**

A premium CV & resume builder: 108 real templates, a guided multi-step editor,
live preview, design customization, ATS checker, cover letter builder, PDF
export, CV upload & import, and a personal dashboard. Static web app — no build
step, no dependencies beyond Google Fonts.

**Try it live:** https://rohan-rusho.github.io/cvora-resume-studio/

## What is new in v1.7.1 — the button fix actually reaches your phone

- **The v1.7.0 button fix was in the CSS, but phones never received
  it.** v1.7.0 changed `style.css` but the page still linked
  `style.css?v=1.6.1`, so a phone that cached that file kept showing
  the old layout with the cut-off buttons. All 10 local files (2 CSS,
  8 JS) now carry `?v=1.7.1`, so a normal reload fetches the new
  versions. From now on the version tag goes up with every release
  that touches CSS or JS.

## What is new in v1.7.0 — colourful icon templates + cut-off buttons fixed

- **4 new colourful, designed templates** in the Creative category:
  Vivid Pop (bold violet banner, rainbow skill chips), Color Block
  (teal sidebar, amber accents), Sunset Creative (hot orange banner,
  photo on the right) and Icon Studio (clean column, icon headings).
  That takes the library from 104 to **108 templates**.
- **Section icons.** Templates with the new `sectionIcons` option draw a
  small icon before each heading: a briefcase for Work Experience, a
  graduation cap for Education, a star for Skills, and more. The icons
  print and export with the document.
- **Rainbow skill chips.** The new `rainbow` skill style cycles the
  skill chips through five soft colours: violet, teal, amber, pink and
  blue.
- **The cut-off buttons are fixed.** On a phone the Preview and Use
  Template buttons in a gallery card now stack full width instead of
  sitting side by side, where they overflowed the narrow card and the
  Use Template button got clipped.
- **Tested:** the template tests now cover all 108 templates plus the
  icon and rainbow rendering (23 tests pass in total).

## What is new in v1.6.1 — cache fix

- **Your phone now picks up new styling on a normal reload.** The two
  CSS links carry `?v=1.6.1`, so a cached old stylesheet can no longer
  keep showing the old layout after a new push. No code change beyond
  the two links.

## What is new in v1.6.0 — mobile UX cleanup

- **The top bar is calm on a phone.** When signed in, the bar shows only
  the logo and the menu button. Your name chip and Log out moved into the
  burger menu, so nothing wraps or crowds.
- **One clear preview on the home page.** Instead of two overlapping CV
  cards you cannot read, the phone shows a single preview card.
- **One clear action first.** The home buttons stack full width, so
  "Create My Resume" is the obvious next step.
- **The editor is organised.** The title sits on its own line, and all
  the actions (change template, dashboard, print, PDF, PNG, JPG and the
  rest) sit in one swipeable row instead of a wrapping wall of small
  buttons. The wizard steps also scroll in one row instead of piling up
  in a cloud of pills.
- **Tested:** `test/nav.test.js` loads the real app and checks the menu
  Log out is wired and toggles with sign-in state (19 tests pass in
  total).

## What is new in v1.5.0 — mobile support

- **The editor preview fits the phone.** Opening the editor now fits the
  A4 page to the screen automatically, and rotating the phone (or resizing
  the window) refits it when it would overflow. The zoom floor was 0.4,
  which could never fit a 320px phone — it is now 0.25. A manual zoom-in
  on a wide screen is still left alone.
- **The preview no longer swims in empty space.** A scaled page kept its
  full A4 layout size, so the scroll area stayed huge. The preview holder
  is now sized to the scaled page, so scrolling and centering are correct
  at any zoom.
- **Landing and gallery fit a phone.** The hero preview cards shrink
  instead of overflowing, template and dashboard grids go two-across,
  stats go two-across, the nav collapses to logo + sign-up + burger menu,
  the preview toolbar wraps, the call-to-action band keeps side margins,
  and toasts stay inside the screen. Heights use `100dvh` where the
  browser supports it, so the mobile address bar no longer jumps the
  layout.

## What is new in v1.4.0

- **4 new premium signature themes** — Emerald Band, Heritage Classic, Navy
  Sidebar and Midnight Band, modelled on the premium CV designs Rusho
  shared. That takes the library from 100 to **104 templates**.
- **Emerald Band** — green header band with the photo beside the name,
  boxed headings and GPA pills.
- **Heritage Classic** — serif classic with a "Curriculum Vitae" kicker
  above the name and the photo on the right.
- **Navy Sidebar** — dark navy sidebar with the photo at the top, teal
  headings and GPA pills on a white main column.
- **Midnight Band** — navy header band, photo on the right, ruled
  uppercase headings.
- **Renderer features behind them** (`js/render.js`, `css/templates.css`) —
  kicker lines, photo on the right in banner/split headers, photo inside
  the sidebar, template-set sidebar colours with a dark-sidebar text mode,
  and GPA pills. All five are optional template fields; the other 100
  templates render exactly as before.

## What is new in v1.3.0

- **Cloud sync (Supabase)** — your CVs, cover letters, job applications,
  version history, favourites and template flags can now live in your own
  Supabase database instead of only in this browser. A revisit from any
  browser or device shows what you saved. Sign in with a real Supabase Auth
  account (email + password) from Dashboard → Account Settings → Cloud sync.
  Changes save to the cloud automatically a moment after you make them.
- **Private by design** — there is no public read anywhere. The five tables
  in `supabase/schema.sql` (`cvora_resumes`, `cvora_letters`,
  `cvora_applications`, `cvora_versions`, `cvora_settings`) all use
  owner-only row-level security: only the signed-in owner can read or write
  their own rows. A visitor who is not signed in sees nothing from the cloud.
- **Safe by default** — without configuration, or when signed out, or when
  the cloud is unreachable, CVora behaves exactly as before: everything
  stays in localStorage and nothing is wiped. An empty cloud never wipes
  your local work, and when the cloud copy differs from this device, CVora
  says so and lets you pick Push or Pull instead of overwriting silently.
- **Setup is yours, in the app** — create a free Supabase project, run
  `supabase/schema.sql` in its SQL editor, create one Auth user, then paste
  the project URL and anon key in the Cloud sync section. Never paste the
  `service_role` key. The same project can serve DevFolio too. Demo accounts
  do not transfer to the cloud; your local CVs push across on the first
  signed-in push.

## What is new in v1.2.0

- **100 templates** — 45 new ones in 9 new categories: Executive (5),
  Healthcare (5), Legal (5), Engineering (5), Sales (5), Finance (5),
  Education (5), Hospitality (5), Freelance (5). Category chips on the
  landing page now show the count per category.
- **Upload an existing CV** (`js/import.js`) — upload a PDF, Word (.docx),
  TXT or Markdown file, or paste the text, and CVora reads it into the
  editor. Name, title, contact details, summary, jobs, education, skills,
  projects, certifications and languages are parsed from the text. From the
  editor it **replaces the current CV's content** (template and design are
  kept); from the dashboard it creates a brand-new CV. Everything stays
  editable afterwards. PDF uses pdf.js and DOCX uses mammoth.js, loaded on
  demand from a CDN — TXT and pasted text work fully offline. Nothing is
  uploaded to a server.
- **Word (.doc) export** — download an editable Word document that opens in
  Microsoft Word, LibreOffice and Google Docs, keeping the CV design.
  Export now covers PDF, PNG, JPG, DOC, TXT, HTML and JSON.
- **Next / Previous buttons** — every editor step now has Previous / Next at
  the bottom, with a "Step X of 9" counter. Next moves to the next section
  automatically and scrolls to the top; the last step becomes "Review your
  CV" and opens the preview. New users no longer have to scroll up to find
  the step buttons.

## What works in this build (v1.3.0)

- **108 templates, genuinely different** — Professional (8), Modern (8),
  Minimalist (7), Creative (11), Technology (6), Student (5), Academic (4),
  Specialized (5), Premium (9), Executive (5), Healthcare (5), Legal (5),
  Engineering (5), Sales (5), Finance (5), Education (5), Hospitality (5),
  Freelance (5). Each has its own layout, header, font, accent, skill
  style, divider and photo treatment. Every thumbnail is the real template
  rendered with sample data — never a generic image.
- **Full customization** — override any template's layout (one column, two
  columns, sidebar left/right, banner), header style, accent color, sidebar
  color, page background, 11 fonts, skills display (text / bars / dots /
  chips), section heading style, divider style, photo shape, name/body size,
  line height, margins, spacing, A4 / US Letter — plus reset. Dark mode for
  the app itself.
- **Multi-format export** — PDF (print, real document), PNG, JPG, Word (.doc),
  plain-text TXT, standalone HTML, and JSON backup with import. PNG/JPG render
  the actual document (web fonts fall back to system fonts in the image — a
  browser limitation, stated in the UI).
- **Multi-step editor** — Personal, Summary, Experience, Education, Skills,
  Projects, Certifications, Languages, Additional sections. Add / edit /
  delete / reorder everywhere; unlimited entries.
- **Live preview** — every keystroke updates the document; zoom, fit,
  full-screen, page estimate. Switching templates never erases information.
- **CV completeness meter** and **version history** — automatic snapshots as
  you edit, restore any earlier version.
- **ATS checker** — 10-point checklist with a score, plus keyword matching
  against a pasted job description.
- **Writing helpers (on-device)** — summary generator, concise rewrite,
  grammar check, stronger achievement bullets, skill suggestions, LinkedIn
  headline generator, interview question generator. Suggestions are always
  shown for review and only applied when you approve them. Nothing is sent
  to any server; nothing is invented about you.
- **PDF export** — the live document prints to a real PDF via the browser
  (A4 by default, US Letter optional). Selectable text, clickable links,
  multi-page. This is not a screenshot: it is the actual document DOM.
- **Dashboard** — all CVs and cover letters, with Edit / PDF / Duplicate /
  Rename / Delete, stats, recent activity, a **job applications tracker**,
  account settings.
- **Cover letter builder** — three styles (Classic / Modern / Bold) matching
  your CV template, live preview, PDF.
- **Autosave** — every change saves to localStorage (debounced) with a
  Saving / Saved indicator; refresh the page and your CV is still there.
  With cloud sync configured and signed in, changes also save to your
  Supabase database a moment later.
- **Admin panel** — stats from local data, template management (activate /
  featured / premium toggles that apply to the gallery immediately), website
  settings (brand name + accent, applied live).

## What is honest, not finished

This build is a **client-side app with an optional cloud backend**. The
following are deliberately local and labelled as such in the UI:

- **Auth is a demo account** stored in localStorage on this device, unless
  you connect Supabase: then Dashboard → Account Settings → Cloud sync
  gives you real Supabase Auth (email + password). Google sign-in is not
  connected.
- **Admin user management is not available** — with no server there are no
  other users to manage.
- **AI features are on-device helpers**, not a live AI model. No personal CV
  data is ever sent anywhere.
- **Premium templates are unlocked** in this build. The data model has
  Free/Premium flags and the admin can toggle them; the paywall needs a
  payment provider (see below).
- **Payments are not connected.** No checkout, no fake payment success.

## Run it

Open `index.html` directly, or serve the folder:

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

## Deploy (GitHub Pages)

Settings → Pages → Deploy from a branch → `main`, `/ (root)`.
Live at `https://<your-username>.github.io/cvora-resume-studio/`.

## Next steps (real backend / AI / payments)

To turn this into the full product described in the brief:

1. **Backend — Supabase** (done in v1.3.0, optional)
   - Create a free project at https://supabase.com, run
     `supabase/schema.sql` in its SQL editor, create one Auth user
     (Authentication → Users → Add user), then paste the project URL and
     anon key in CVora: Dashboard → Account Settings → Cloud sync. Sign in
     and press "Push my CVs to cloud" once.
   - Tables: `cvora_resumes`, `cvora_letters`, `cvora_applications`,
     `cvora_versions`, `cvora_settings` — all with owner-only row-level
     security, so a user can only read/write their own rows. There is no
     public read. The same project can serve DevFolio (run both schema
     files in the same SQL editor).
   - Google OAuth via Supabase Auth is still to do; sign-in is email +
     password only.
2. **AI — any provider**
   - `OPENAI_API_KEY` (or Anthropic `ANTHROPIC_API_KEY`) on the server only —
     never in frontend code. The on-device helpers in `js/editor.js`
     (`generateSummary`, `improveBullet`, `suggestSkills`, `grammarCheck`)
     are the exact integration points: replace them with server calls that
     return suggestions for the user to approve.
3. **Payments — Stripe**
   - `STRIPE_SECRET_KEY` (server) + `STRIPE_PUBLISHABLE_KEY` (client).
     Gate premium templates by subscription status; the premium flags already
     exist in the data model.

## Project structure

```
cvora-resume-studio/
  index.html            — landing, gallery, editor, dashboard, cover, admin
  css/style.css         — app chrome, landing, editor, print
  css/templates.css     — the CV document: 108 configs, one renderer
  js/templates.js       — all 108 template definitions
  js/store.js           — local data: resumes, letters, demo auth, admin flags
  js/cloud.js           — Supabase cloud sync (optional, v1.3.0)
  supabase/schema.sql   — 5 tables, owner-only row-level security
  test/cloud.test.js    — mocked-Supabase tests for the sync layer
  js/render.js          — CV renderer (preview, thumbnails, print)
  js/editor.js          — wizard, design, sections, ATS, writing helpers
  js/import.js          — CV upload & import (PDF/DOCX/TXT/paste → editable CV)
  js/export.js          — PDF/PNG/JPG/DOC/TXT/HTML/JSON export
  js/app.js             — views, gallery, dashboard, cover letters, admin
```

## License

MIT — see [LICENSE](LICENSE).
