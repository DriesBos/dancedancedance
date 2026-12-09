# Storyblok project scripts

`create-project.mjs` turns a small JSON file into a **draft** `Page Project`
story under `projects/` and uploads the images it references. It never
publishes; review and publish in the Storyblok editor.

## Setup

Create a personal access token in Storyblok (My account → Personal access
tokens) and add it to `.env.local`:

```
STORYBLOK_MANAGEMENT_TOKEN=...
```

## Use

```
node scripts/storyblok/create-project.mjs path/to/project.json --dry-run
node scripts/storyblok/create-project.mjs path/to/project.json
```

See `example/project.json` for the shape. Image paths are relative to the JSON
file (PNG, JPEG, WebP or GIF). Images go to the `Projects` asset folder if it
exists.

- `intro` builds the standard first row: role/output on the left, the text with
  a "more" expander on the right.
- Each entry in `rows` is a `Blok Container`: `wide` sets `wideColumns`,
  `behaviour` sets `columnBehaviour` (`none`, `stack`, `hide-first`).
- A column is one of `{ "image" }`, `{ "video": { "muxPlaybackId", "placeholder", "aspectRatio" } }`,
  `{ "slider": [...] }`, `{ "text" }` or `{ "text", "more", "details" }`.
- Videos are hosted on Mux: upload there first and use the playback id.
- `category` must be one of: Ecommerce, Personal, Website, App, Concept, Mobile, Startup, Agency, Tools.
- Prev/next navigation is automatic (project list order), nothing to set.
