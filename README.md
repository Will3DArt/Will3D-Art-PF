# Tung Nguyen Portfolio — GitHub Pages + Pages CMS

This version removes Supabase completely. The public site is a static HTML/CSS/JavaScript portfolio; profile and project content live in JSON files in the GitHub repository. Pages CMS provides a separate editor at https://app.pagescms.org/ and commits your changes back to GitHub.

## Included features

- Behance-inspired profile page with avatar, banner, role, location, availability, bio, stats and social links.
- Responsive project gallery with category filters.
- Project detail view with Markdown article content.
- Multiple YouTube videos per project (one URL per CMS list item).
- Optional Behance project link and optional Behance iframe embed URL.
- Publish/unpublish toggle and manual display order.
- Upload profile/avatar/banner/project thumbnail images into `assets/uploads/` through Pages CMS.
- No admin buttons, login form, owner password or editing controls are exposed on the public website.
- No database or always-on backend is required.

## Repository structure

```text
.
├── .pages.yml               # Pages CMS editor configuration
├── .nojekyll                # Keep GitHub Pages from running Jekyll on this static site
├── index.html               # Public portfolio UI
├── app.js                   # Reads JSON content and renders the site
├── data/
│   ├── profile.json         # Editable profile information
│   └── projects.json        # Editable list of projects
└── assets/
    └── uploads/             # Images uploaded from Pages CMS
```

## 1. Create or choose a GitHub repository

1. Create a repository, for example `tung-portfolio`.
2. Upload the contents of this folder to the repository root. Keep the `.pages.yml` file at the root.
3. For GitHub Free personal accounts, GitHub Pages requires a public repository. A public repository means source files and portfolio content (including uploaded images) can be viewed by anyone. This is normally acceptable for a public portfolio; do not store passwords, private documents or API secrets in this repository.
4. Open **Settings → Pages**.
5. Under **Build and deployment**, choose **Deploy from a branch**.
6. Choose branch `main` and folder `/ (root)`, then Save.
7. Wait for GitHub Pages to publish the site. Its URL is usually `https://YOUR-USERNAME.github.io/tung-portfolio/`.

For a personal account's primary site, the repository name can instead be `YOUR-USERNAME.github.io`.

## 2. Connect Pages CMS

1. Open https://app.pagescms.org/.
2. Choose **Sign in with GitHub**.
3. Install/authorize the Pages CMS GitHub App for the account that owns your portfolio repository. Give it access only to this repository if the installation screen offers that option.
4. Select your portfolio repository and its `main` branch.
5. Pages CMS reads `.pages.yml` at the repository root. It should show two entries in the sidebar: **Profile information** and **Portfolio projects**.
6. Open each entry and confirm the fields are visible. The hosted app can validate/edit `.pages.yml` if you need to adjust the configuration.

Only GitHub users who have write access to the repository (or collaborators you explicitly invite through Pages CMS) should be able to save content. The public website does not contain a separate admin login or owner password.

## 3. Edit profile information

Open **Profile information** in Pages CMS. You can edit:

- Display name, role/title, location and availability.
- Biography.
- Avatar and banner images.
- My Behance URL and contact email.
- Appreciations, follower and following figures.
- Whether to show statistics.
- Additional social links (each link has a label and URL).

Click Save in Pages CMS. The change is committed to GitHub; if GitHub Pages is publishing from `main`, the public site updates after the Pages deployment finishes.

## 4. Add and manage projects

Open **Portfolio projects**. The project editor is a list stored in `data/projects.json`.

- Create a new item to add a project; edit an existing item to update it.
- `Project URL slug` must be unique and use lowercase letters, numbers and hyphens, such as `my-new-character-art`.
- Add a thumbnail using the image field. Uploaded images are stored in `assets/uploads/`.
- Use **Article content** for formatted Markdown. Supported basics include headings (`##`), paragraphs, bold (`**text**`), italic (`*text*`), bullet lists and HTTPS links.
- In **YouTube videos**, add one video URL per row. Supports standard YouTube URLs, `youtu.be`, Shorts and Live URLs.
- Add the normal Behance project URL to show a button linking to Behance.
- If you want the Behance project embedded inside the detail page, paste the `src` URL from Behance's embed iframe into **Behance embed URL**. Do not paste the entire `<iframe>` HTML. The embed may still be restricted by Behance/browser privacy settings.
- Set **Published on portfolio** to false to hide a project from the public gallery. Important: this is only a display toggle. In a public GitHub repository, the underlying JSON remains publicly readable, so do not put confidential or unreleased material in the file.
- Smaller **Display order** numbers appear first.

Save changes in Pages CMS. A Git commit is created and GitHub Pages republishes the static site.

## 5. How access and security work

- Visitors only receive the public portfolio HTML, JavaScript, JSON data and published media. There are no edit buttons or admin controls on the public website.
- Content editing happens on the separate Pages CMS hosted app after GitHub sign-in and repository authorization.
- The real permission boundary is GitHub repository write access / Pages CMS authorization, not a password hidden inside front-end JavaScript.
- A public GitHub repository exposes all tracked files, including `data/profile.json`, `data/projects.json`, `.pages.yml` and uploaded media. Keep private information and secrets out of it. A project marked unpublished is hidden in the portfolio UI only; its record is still readable from the repository's JSON file.
- The free GitHub Pages setup for personal accounts requires a public repository. GitHub Pages sites are public internet sites.

## 6. Local preview

Run a local static server from this folder:

```bash
python -m http.server 8000
```

Then open http://localhost:8000. The site fetches `data/profile.json` and `data/projects.json`, so do not open `index.html` directly using `file://`.

## Notes

- This package is preconfigured for a GitHub Pages project site with the content stored at the repository root. Relative data and upload paths also work when the repository is published under `https://USERNAME.github.io/REPOSITORY/`.
- If you use a custom domain, the same relative paths continue to work.
- This package does not connect to or modify your GitHub account automatically. You must upload it to your repository and authorize Pages CMS yourself.
- The four initial project records use titles visible in the profile context but have blank thumbnails, descriptions, videos and Behance project URLs. Complete these fields in Pages CMS before treating the entries as finished portfolio case studies.
