# U-Manage

**Explore and compare uncertainty management tactics across the 14 dimensions of a classification framework.**

U-Manage is a web app for working with classified **uncertainty management tactics**: techniques that identify, represent, analyse or mitigate uncertainty in software systems. Load a spreadsheet with one row per tactic, pick the tactics you are interested in, and compare them side by side or see how they spread across the categories of the classification framework. This makes it easy to see where tactics overlap, where they differ, and which categories no tactic covers.

A single approach often serves more than one purpose, so it can be described by several classified tactics (one per purpose) grouped under a common ID; in the app these are numbered T1, T2, …

The app is a static website: plain HTML, CSS and JavaScript with no build step and no server-side code. Spreadsheets are read in the browser and are never uploaded anywhere.

![Compare view](app/assets/app-compare.png)

## Quick start

```bash
git clone https://github.com/Gricel-lee/U-Manage.git
cd U-Manage/app
npm start            # or: python3 -m http.server 8000
```

Open <http://localhost:8000/>. The bundled data set loads automatically; select tactics on the left to compare them. No installation is needed beyond Node.js 18+ (or Python 3).

## Features

- **Loads data automatically.** The first spreadsheet listed in `data/datasets.json` opens on start. You can switch to another bundled file, open your own `.xlsx`/`.csv` file, or drop a file onto the page.
- **Select what to show.** Pick whole IDs (all their uncertainty tactics) or individual tactics. You can also filter the list by ID, domain or description.
- **Compare view.** One column per uncertainty tactic, grouped by ID, and one row per dimension, grouped into four themes:
  - Categories are coloured chips, and the same category always has the same colour.
  - Low/Medium/High dimensions are shown as level meters: green where higher is better, orange where higher is a cost.
  - *Show evidence* displays the evidence text under each value. Otherwise, hover over a value to read it.
  - *Dim identical rows* fades the dimensions on which all selected tactics agree, so the differences stand out.
- **Classification framework map.** Every dimension with all of its categories. Each selected tactic appears as a coloured marker inside the category it belongs to, which makes it easy to compare several IDs at a glance.
- **Classification framework reference.** Definitions of all dimensions and categories, the spreadsheet format, and a downloadable CSV template.
- **Problem reporting.** After a file is loaded, a box lists every problem with its row and column, and explains how to fix it. Affected cells are outlined in red. Reported problems are:
  - missing or misnamed columns;
  - cells without the `Category::evidence` structure;
  - unknown categories;
  - empty cells;
  - rows without an ID.
- **Print / PDF.** Prints the current view in landscape layout, or saves it as a PDF through the browser's print dialog.
- Works in light and dark mode and on small screens.

| Classification framework map | Problems found in a file |
| --- | --- |
| ![Classification framework map](app/assets/app-map.png) | ![Problem report](app/assets/app-file-errors.png) |
| **Compare view with evidence** | **Classification framework reference** |
| ![Compare view with evidence](app/assets/app-compare-evidence.png) | ![Classification framework reference](app/assets/app-reference.png) |

## Running it locally

Run these commands from the `app/` folder. The page loads its data files over HTTP, so it must be served by a web server. Opening `index.html` directly from disk will not load the data.

With Node.js 18 or later:

```bash
npm start            # serves the app at http://localhost:8000/
```

Or with Python:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

## Spreadsheet format

One row per uncertainty tactic. The first sheet of an `.xlsx` file is used; `.csv` files must be UTF-8.

| Column | Required | Content |
| --- | --- | --- |
| `ID` | yes | Groups uncertainty tactics; rows with the same ID are shown together and numbered T1, T2, … |
| `Domain`, `Description`, `Notes` | no | Free text shown in tooltips and in the list of tactics |
| one column per dimension | yes | `Category::evidence` (see below) |

The dimension columns must be named **exactly**:

`Purpose`, `Lifecycle`, `Frequency`, `Dimensionality`, `Positive Effect`, `Negative Effect`, `Uncertainty Reduction`, `Goal Persistence`, `Overhead`, `Memory`, `Development Effort`, `Deployment Effort`, `Technical Foundation`, `Assurance Type`

Each dimension cell contains the category, then `::`, then the evidence for the classification:

| Cell | Meaning |
| --- | --- |
| `Medium::Kalman filter runs every control cycle` | category *Medium* with evidence |
| `Formal::` | category *Formal* without evidence |
| `?` or `?::not reported` | the dimension is not classified |
| `Representation; Analysis::…` | several categories (only for *Purpose*) |

Category names are not case-sensitive, but they must be one of the categories of that dimension (see the *Classification framework reference* tab). Other columns are ignored and listed in a note under the problems box.

`data/example_with_errors.csv` shows each kind of problem the app reports. Open it with `?data=example_with_errors.csv` (see below).

## Link parameters

You can link to a specific view by adding parameters to the address:

| Parameter | Example | Effect |
| --- | --- | --- |
| `data` | `?data=tactics_evaluation.xlsx` | loads a file from `data/` |
| `ids` | `?ids=2025PasslerJSS,2024CarwehlSEAMS:T1` | selects all uncertainty tactics of an ID, or a single one with `ID:T<number>` |
| `view` | `?view=map` | opens `compare`, `map` or `reference` |
| `evidence` | `?evidence=1` | turns on *Show evidence* |

## Adding or replacing data files

1. Put the `.xlsx` or `.csv` file in `data/`.
2. List it in `data/datasets.json`. The first entry is the file that opens on start:

   ```json
   [
     { "file": "tactics.xlsx", "label": "tactics.xlsx" },
     { "file": "tactics_evaluation.xlsx", "label": "tactics_evaluation.xlsx" }
   ]
   ```

3. Run `npm test`. The tests check that every listed file loads without problems.

## Changing the classification framework

All dimensions, categories and definitions live in [`app/src/taxonomy.js`](app/src/taxonomy.js). For each dimension you can set:

- `kind: "ordinal"` to show its categories as a scale (each category needs a `level`);
- `multi: true` to allow several categories per cell.

Validation, all views and the CSV template follow this file automatically.

## Tests

From the `app/` folder:

```bash
npm test             # or: node --test tests/
```

The tests use Node's built-in test runner and need no dependencies. They cover:

- reading cells and sheets, including every kind of reported problem;
- reading `.xlsx` and `.csv` files, including the CSV template;
- the classification framework definition;
- the bundled data files;
- rendering of all views against a minimal DOM, including a check that spreadsheet text is never interpreted as HTML;
- the syntax of every source file.

## Deploying to GitHub Pages

The repository includes two GitHub Actions workflows:

- [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs the tests on Node.js 18, 20 and 22 on every push and pull request.
- [`.github/workflows/pages.yml`](.github/workflows/pages.yml) runs the tests again and then publishes the app on every push to the default branch (`main` or `master`).

1. Put the contents of this folder at the root of a GitHub repository and push it.
2. In the repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The next push to the default branch publishes the app at `https://<user>.github.io/<repository>/`.

On a free GitHub plan, Pages requires the repository to be public. Because the app is static, any other static host (Netlify, Vercel, a university web server) works too: copy `index.html`, `styles.css`, `src/`, `vendor/` and `data/`.

## Project structure

All app files are in `app/`:

```
index.html            page layout
styles.css            styles (light/dark theme, print layout)
src/taxonomy.js       dimensions, categories and definitions
src/parse.js          cell and sheet parsing, validation, comparison models
src/load.js           reading .xlsx/.csv files
src/render.js         views (compare, classification framework map, reference, problems box, tactic list)
src/colors.js         colour assignment
src/main.js           app state and event handling
data/                 bundled spreadsheets, datasets.json and example_with_errors.csv
vendor/xlsx.mjs       SheetJS Community Edition 0.20.3 (spreadsheet reader)
tests/                automated tests
scripts/serve.mjs     small local web server
assets/               screenshots used in this README and example PDF exports (report-*.pdf)
```

## Third-party software

[SheetJS Community Edition](https://sheetjs.com/) 0.20.3 is included in `vendor/` under the Apache License 2.0 (see `vendor/SHEETJS-LICENSE`).
