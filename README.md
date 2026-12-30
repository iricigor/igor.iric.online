igor.iric.online

Static site files are in `$web` and are deployed by the Azure Static Web Apps workflow.

All HTML pages include Cloudflare Web Analytics for visitor tracking.
Keep the analytics snippet before `</body>` when adding or updating pages.
Their footers link to the Cloudflare analytics dashboard (requires Cloudflare access).

In `/qc/`, the 2+1D and 3+1D Moment in time sliders briefly pause at
-1, 0, and +1 while dragging or playing. Other slice sliders retain their zero-only stop.
Playback controls across all QC views use compact rectangular buttons with visible
Play/Pause/Replay labels and matching icons, aligned beside each slider's heading.
Slider values stay on the slider row (or centered inside the U-shaped track).
Selected shape cards in 1D, 2D, and 2+1D use bold, solid borders in the graph's
shape color, with neutral name badges and filled colored dots. Selected 3D and
4D cards also have tinted containers and filled name badges. Inactive cards
have dashed borders and hollow dots.
2D starts with a single solid curve. Selecting a shape pauses morph playback
and sets its canonical discriminant: Circle +1, Parabola 0, Hyperbola -1.
Intermediate morphs have no selected card. The Select multiple switch in the
top-right corner of the shapes heading shows all three references initially, then allows independent
visibility toggles with Visible/Hidden badges. Turning it off hides the
references without changing the current curve. The mode survives dimension-tab
changes but is not saved across page loads; Reset restores single-shape mode.
With discriminant animation off, single-shape mode retains a solid canonical
curve; comparison mode preserves the reference-only plot.
The 3D slicing plane (including the second slice in 4D) splits surface patches
at the cut. The far surface, plane and intersection, then near surface are
painted in order, so the far side of the intersection is obscured rather than
floating above the shape. The inset retains the complete 2D section.
Dimension tabs have stable geometric icons and pale bottom gradients (25% color,
fully transparent two-thirds of the way up). The 4D tab keeps its paired-cube
icon and purple tint when renamed 3+1D in space/time mode; blue marks the selected tab.
The tab bar keeps the same total width in both modes. Its 400px of tab space
holds five 80px tabs, or four 90px tabs with a reserved 40px slot for 2+1D.
The border, padding, and gaps add 14px; on mobile these proportions scale to
the available width so the surrounding header controls do not shift.
The reserved slot reveals a small plus button on hover or keyboard focus that opens the menu, focuses
Show space + time views, and highlights that row three times without changing
the setting. Reduced-motion users get a steady highlight instead.

The `/cv/` page (`$web/cv/index.html`) summarizes `$web/assets/files/IRIC-CV-2026.pdf`.
When replacing the PDF, update the HTML summary and both download links.
The CV shares the homepage styles and scripts, with layout rules in `$web/assets/css/cv.css`.
Experience rows use native `details` elements and start closed. Keep the
archive year in the link text for historical employer websites.

The `/qc/` interactive quadratic-curve explorer supports English (the default),
Serbian Latin (`sr-Latn`), and Czech (`cs`). The header language selector applies
to every dimension, including the optional space/time views, and saves the choice
in `localStorage` as `qc-language`. Equations, variable names, slider values, and
the current view are unchanged when switching languages.
On the first visit without a saved language, the browser requests the visitor's
country from `https://api.country.is/`: Serbia (`RS`) selects Serbian Latin,
Czechia (`CZ`) selects Czech, and all other countries use English. This sends the
visitor's IP address to that third-party service. The detected choice is saved
under the same key; manual changes override it, including while a lookup is
pending. Saved choices skip the lookup on later visits. Failed or timed-out
lookups keep English (or a manual choice) and retry on the next visit.
If browser storage is unavailable, the page still works but cannot remember
preferences across visits.
Small SVG flags identify the languages (Union Jack for English). Browsers with
customizable selects also show flags in the options; older browsers show the
selected flag beside the native text selector.
The settings menu groups controls under Appearance, Visualization, and About,
with translated headings and horizontal dividers.
Translations are in `$web/qc/i18n.js`, keyed by the original English text.
Static text nodes and accessibility attributes are translated without replacing
controls or math markup; dynamic labels use `qcI18n.t` at rendering time.
Keep internal shape identifiers and playback states in English.
Run the focused localization checks with
`node --test tests\qc-i18n.test.cjs tests\qc-language.test.cjs`.

The QC page shows a compact latest-comment preview at the bottom of the right
column beneath the controls on every desktop view (after the panels on mobile). Clicking it
opens GraphComment in a modal drawer sliding in from the right; the close button,
Escape, or clicking the backdrop dismisses it. The full embed loads on first open.
The hamburger menu's "Leave a comment" action opens the same drawer.
It uses the public shortname `Igor-Iric-QC`. Configuration is in `$web/qc/comments.js`.
The preview displays approved public comments as plain text, capped at 240
characters, using GraphComment's site-wide recent-comments widget endpoint.
Keep this GraphComment site dedicated to QC. All dimension views
and PR previews share the stable thread UID `quadratic-curves` and canonical URL
`https://igor.iric.online/qc/`; keep the UID unchanged so comments stay attached.
The surrounding labels and GraphComment controls follow the page language using
GraphComment's documented `__semio__gcSetLang` command (Czech uses its `cz` code).
GraphComment does not provide Serbian, so Serbian mode shows a translated notice
and uses English widget controls. Language changes do not reload the discussion
or translate user content. If comments cannot load, a notice appears without
blocking the explorer. Manage moderation in the GraphComment back-office.
Run its focused checks with `node --test tests\qc-comments.test.cjs`.

In 2D through 4D, the reference sidebar keeps degenerate quadrics in a compact
disclosure. It contains only genuinely new quadratic degeneracies: crossing
lines in 2D, a cone in 3D (including the 2+1D view), and two cone types in 4D.
Linear lower-dimensional objects and extrusions from earlier dimensions are
intentionally omitted.

QC terminology was cross-checked against two sources per language for conics:

| English | Serbian Latin | Czech |
| --- | --- | --- |
| Circle | Kružnica | Kružnice |
| Ellipse | Elipsa | Elipsa |
| Parabola | Parabola | Parabola |
| Hyperbola | Hiperbola | Hyperbola |

- Serbian: [University of Belgrade, Matematika 2](https://enastava.matf.bg.ac.rs/~svetlik/20242025/Matematika2/Materijali/Matematika2_20242025deo13.pdf)
  and [Math10, Elipsa, parabola, hiperbola](https://www.math10.com/sr/visha-matematika/analitichka-geometrija/elipsa-parabola-hiperbola.html).
- Czech: [Charles University, Kuželosečky](https://www2.karlin.mff.cuni.cz/~portal/analyticka_geometrie/kuzelosecky.php?kapitola=kuzelosecky)
  and [Honza Beran, Kružnice](https://www.honzaberan.cz/ucebnice/matematika-ss/analyticka-geometrie/kuzelosecky/kruznice/).

For surfaces, Serbian **sfera**, **elipsoid**, **jednograni/dvograni hiperboloid**
and **hiperbolički paraboloid** follow
[Belgrade's curves and surfaces notes](https://web1.grf.bg.ac.rs/p/learning/jedanaesta_nedelja_1587381805480.pdf)
and [Niš's descriptive geometry notes](https://project.gaf.ni.ac.rs/earchi/sites/default/files/2020-03/GPA_6%20srb%20Nis.pdf).
Czech **kulová plocha**, **elipsoid**, **jednodílný/dvojdílný hyperboloid**
and **hyperbolický paraboloid** follow
[Brno's Kvadriky](https://math.fce.vutbr.cz/~halfarova/Kvadriky.pdf)
and [South Bohemia's Kvadriky](https://home.pf.jcu.cz/~kvadriky/kapitola2/Kap_2_2.pdf).
Use the curve/surface terms, not the filled disk or ball.
The existing 4D A/B/C labels are illustrative identifiers, not a standardized
classification.

The `/maps/` directory (`$web/maps/index.html`) lists published isometric maps.
To add a map, add a card to that page with its verified public URL, place name,
and country, plus a 960 x 600 WebP screenshot in `$web/maps/previews`.
Previews are static captures of the live maps with interface panels hidden;
refresh the corresponding image when a map changes. The directory uses green
colors and the same display/body fonts as the map sites, without changing shared
homepage styles. The homepage navigation intentionally does not link to this page.

The maps page shows a compact latest-comment excerpt above the map cards and the
full GraphComment form below them, using the public shortname `Igor-Iric-Maps`.
Configuration is in `$web/maps/comments.js`. The preview uses the same public
endpoint as GraphComment's recent-comments widget and renders approved comments
as plain text, capped at 240 characters. Keep this GraphComment site dedicated to
the maps page: its recent-comment feed is site-wide. The full form shows ten
discussions at a time, newest first by default; GraphComment can remember a
visitor's own sort preference. The stable thread UID is `isometric-maps`, with canonical URL
`https://igor.iric.online/maps/`; do not change the UID or comments will detach.
PR previews use the same discussion as production. Manage spam protection and
comment approval in the GraphComment back-office. If GraphComment is blocked or
unavailable, the page displays a notice and the map links remain usable.

`index.html` is the redesigned homepage. The original homepage is preserved at
`/index2.html` and excluded from search indexing. The redesigned homepage reuses the existing portrait
(`assets/img/DKF1.png`) and CV, with its own `assets/css/index2.css` and
`assets/js/index2.js`. The hamburger menu switches between Neumorphism,
Claymorphism and Liquid glass; the sun/moon switch toggles light and dark. Both
choices are saved in `localStorage`. The header shows current Prague weather from
[Open-Meteo](https://open-meteo.com/) (free, no key, attribution in the footer)
and hides it if the request fails. A message banner shows the text of
[this gist](https://gist.github.com/iricigor/65d01d962a99bd4da356c5c47a3b570c);
edit the gist to change it, or empty it to hide the banner. GitHub may cache the
raw gist for about five minutes.
