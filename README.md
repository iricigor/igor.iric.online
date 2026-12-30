igor.iric.online

Static site files are in `$web` and are deployed by the Azure Static Web Apps workflow.

All HTML pages include Cloudflare Web Analytics for visitor tracking.
Keep the analytics snippet before `</body>` when adding or updating pages.
Their footers link to the Cloudflare analytics dashboard (requires Cloudflare access).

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
Small SVG flags identify the languages (Union Jack for English). Browsers with
customizable selects also show flags in the options; older browsers show the
selected flag beside the native text selector.
Translations are in `$web/qc/i18n.js`, keyed by the original English text.
Static text nodes and accessibility attributes are translated without replacing
controls or math markup; dynamic labels use `qcI18n.t` at rendering time.
Keep internal shape identifiers and playback states in English.
Run the focused localization checks with `node --test tests\qc-i18n.test.cjs`.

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
