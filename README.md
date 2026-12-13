igor.iric.online

Static site files are in `$web` and are deployed by the Azure Static Web Apps workflow.

The `/maps/` directory (`$web/maps/index.html`) lists published isometric maps.
To add a map, add a card to that page with its verified public URL, place name,
and country, plus a 960 x 600 WebP screenshot in `$web/maps/previews`.
Previews are static captures of the live maps with interface panels hidden;
refresh the corresponding image when a map changes. The directory uses green
colors and the same display/body fonts as the map sites, without changing shared
homepage styles. The homepage navigation intentionally does not link to this page.
