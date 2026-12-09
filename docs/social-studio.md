# Social studio (Instagram)

Instagram posts made from the Storyblok projects, reviewed in batches and
posted from an elastic queue. Same idea as the Kyo no Kyoto auto poster
(`/dev/socials` there), without a database: the queue is a file in this repo.

## Use it

1. `pnpm dev`, open <http://localhost:6001/dev/social>.
2. **Ideas**: one card per project. Pick a template (Carousel, Cover, Grid,
   Text card), a format (4:5, 1:1, 9:16) and a theme, choose and order the
   images, edit the headline, caption, hashtags and alt text. **Approve to
   queue** adds it to `content/social/queue.json`.
3. **Queue**: the approved posts with their planned date. Edit and **Save
   changes**, move a post **Earlier** / **Later**, **Remove** it, or **Mark
   posted** after posting it by hand.
4. Commit `content/social/queue.json` with the rest of your changes.
5. Until the Instagram publisher exists: `pnpm social:export` (with `pnpm dev`
   running) renders every approved post to
   `content/social/export/<post id>/<slide>.jpg` (gitignored). Post them,
   paste the caption from **Copy caption**, then **Mark posted**.
   `pnpm social:export -- <post id>` renders one post.

Deploy previews and branch deploys show the studio read-only (the queue can
only change where the repo is). Production builds don't have it: the route
404s unless `NEXT_PUBLIC_SOCIAL_STUDIO` is set, which `next.config.mjs` does
only for Netlify's `deploy-preview` and `branch-deploy` contexts.

## Elastic buffer

`src/lib/social/schedule.ts`, rules in the queue file's `settings` (editable
under **Posting rules**):

- The approved posts are spread over `targetDays` (30): the gap between posts
  is `targetDays / queued`, kept between `7 / maxPerWeek` (3 a week) and
  `7 / minPerWeek` (1 a week). A deep queue posts faster, a thin one slower.
- The next post waits that gap after the last published post, at `time`
  (18:00) in `timeZone` (Europe/Amsterdam), at most one post a day, only on
  `weekdays`.
- The studio warns when the queue runs out within `warnDays` (21).
- Nothing is stored: approving, removing or posting re-plans the rest.
  `duePost()` answers "is a post due now?" for the publisher.

## Pieces

| File | What |
| --- | --- |
| `src/lib/social/candidates.ts` | Storyblok projects to sources: thumbnail, slides, every image, slider image and video poster, and the project copy |
| `src/lib/social/drafts.ts` | Templates that fit a source, default drafts, slides of a post |
| `src/lib/social/caption.ts` | Caption, hashtags and alt text from the CMS data |
| `src/lib/social/schedule.ts` | Elastic buffer (tested in `schedule.source.test.mjs`) |
| `src/lib/social/queue.ts`, `src/app/dev/social/actions.ts` | Queue file, read and written in `next dev` only |
| `src/components/social/SocialPost` | The templates, drawn at 1080 px wide |
| `src/app/dev/social/render` | One slide at full size: `/dev/social/render?id=<post id>&slide=<n>` |
| `scripts/social-export.mjs` | Screenshots the render route to JPEGs |

## Next: Instagram Graph API

Same setup as Kyo no Kyoto (`docs/instagram-autopost.md` there): a
Professional account, a Meta app with `instagram_business_basic` and
`instagram_business_content_publish`, a long-lived token refreshed weekly.

Planned publisher: a scheduled GitHub Action (daily, 18:00 Amsterdam) that
reads `content/social/queue.json`, asks `duePost()`, renders the slides with
`social:export` against a local `next start`, uploads them where Instagram
can fetch them (Storyblok asset or Netlify Blobs), publishes (single image or
carousel container → `media_publish`) with `fullCaption()`, then commits the
queue back with `status: published`, `publishedAt` and `instagramId` (or
`failed` and `error`). Secrets: `INSTAGRAM_USER_ID`, `INSTAGRAM_ACCESS_TOKEN`.
