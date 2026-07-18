# NOT AN INFLUENCER — Partner Site

A single-page partner / sponsor deck for **NOT AN INFLUENCER**.

## What's in this folder

```
index.html      → the site (open this)
support.js      → runtime it needs
assets/         → logos, images, partner marks, media components
.nojekyll       → tells GitHub Pages to serve files as-is
```

## View it locally

Double-click `index.html`, or run a tiny local server from this folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000 in a browser.

> An internet connection is required — the page loads React from a CDN.

## Publish it free with GitHub Pages

1. Push this folder's contents to a GitHub repository (the files must sit at the repo root, so `index.html` is at the top level).
2. In the repo, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Pick the `main` branch and the `/ (root)` folder, then **Save**.
5. Wait ~1 minute — GitHub gives you a public link like
   `https://<your-username>.github.io/<repo-name>/`

Send that link to sponsors.

## Notes

- Some image/video tiles are drop-in placeholders. To lock real photos or
  clips into them permanently, replace the placeholder components with plain
  `<img>` / `<video>` tags pointing at files you add to `assets/`.
- Contact details live near the bottom of `index.html` (search for
  `partnerEmail` and `igHandle`).
