igor.iric.online

Static site files are in `$web` and are deployed by the Azure Static Web Apps workflow.

All HTML pages include Cloudflare Web Analytics for visitor tracking.
Keep the analytics snippet before `</body>` when adding or updating pages.
Their footers link to the Cloudflare analytics dashboard (requires Cloudflare access).

In `/qc/`, the 2+1D and 3+1D Moment in time sliders briefly pause at
-1, 0, and +1 while dragging or playing. Other slice sliders retain their zero-only stop.

The `/cv/` page (`$web/cv/index.html`) summarizes `$web/assets/files/IRIC-CV-2026.pdf`.
When replacing the PDF, update the HTML summary and both download links.
The CV shares the homepage styles and scripts, with layout rules in `$web/assets/css/cv.css`.
Experience rows use native `details` elements and start closed. Keep the
archive year in the link text for historical employer websites.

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
