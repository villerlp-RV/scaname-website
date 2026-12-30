# scaname.com

The Scaname website, hosted on GitHub Pages: a landing page plus Support,
Privacy policy, Terms of service and Delete your account. Plain static files,
no build step. Every change merged to `main` is live in about a minute.

- `CNAME` sets the custom domain (scaname.com). Don't delete it.
- `.nojekyll` tells GitHub Pages to serve the files as they are.
- `/privacy`, `/terms`, `/support` and `/delete-account` work without `.html`;
  unknown addresses show `404.html`.
- `privacy.html` and `terms.html` mirror the in-app pages in the app repo
  (`src/pages/PrivacyPolicy.jsx`, `TermsOfService.jsx`). Keep them in step.
- Screenshots use fictional people and companies only. Never put a real
  person's card on the public site.

## Updating the stylesheet or script
`site.css` and `site.js` are linked with a version (`?v=<hash>`) so browsers
fetch the new file as soon as it changes (GitHub Pages lets browsers cache
files for 10 minutes). After editing either one, update the version in every
`.html` file, e.g. with the first 8 characters of `sha1sum assets/site.css`.

## Guides (`/guides`)
`guides.html` lists the articles in `guides/`. To add one, copy an existing article,
then add it to `guides.html` and `sitemap.xml`. Check every how-to step against the
maker's own help page, describe only what the app really does, and don't name competitors.

## Trade show calendar (`/shows`)
`shows.html` and the calendar files in `shows/` are built from
`tools/shows.json` by `tools/build_shows.py` (page layout:
`tools/shows.template.html`). To add or change a show, check its dates on the
official site, edit `shows.json` (and its `checked` date), then run
`python3 tools/build_shows.py` and commit everything it changed. Shows that have
ended are hidden on the page right away and drop out of the files on the next build.
The build also writes `shows/list.json`, which the app reads for Event mode: add
keys if needed, but don't rename or remove any. Give a show a short `"event"`
name if its name is over 60 characters. No show logos; names and links only.

## Search details
- `sitemap.xml`: set a page's `<lastmod>` to the day its content really changed.
- Every page has JSON-LD in its `<head>`. The home and support pages repeat their FAQ there, so change
  both when a question, answer or price changes. Prices are also in `llms.txt`,
  `business-card-scanner-no-subscription.html` and the home comparison table.
- Titles: 30 to 60 characters. Descriptions: 110 to 160.
- No tracking code, and no customer quotes or numbers unless they're real and used with permission.
