'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  markSocialPostPublished,
  moveSocialPost,
  removeSocialPost,
  saveSocialPost,
  saveSocialSettings,
} from '@/app/dev/social/actions';
import SocialPost from '@/components/social/SocialPost/SocialPost';
import { fullCaption } from '@/lib/social/caption';
import { draftPost, slidesOf, switchTemplate, templatesFor } from '@/lib/social/drafts';
import { planSchedule } from '@/lib/social/schedule';
import {
  SOCIAL_FORMAT_LABEL,
  SOCIAL_FORMAT_SIZE,
  SOCIAL_FORMATS,
  SOCIAL_TEMPLATE_LABEL,
  SOCIAL_THEMES,
  type SocialPostDraft,
  type SocialQueue,
  type SocialQueueItem,
  type SocialScheduleSettings,
  type SocialSource,
} from '@/lib/social/types';
import styles from './SocialStudio.module.sass';

const PREVIEW_WIDTH = 360;
const CAPTION_LIMIT = 2200;
const HASHTAG_LIMIT = 30;
const MEDIA_LIMIT = { cover: 1, text: 1, grid: 4, carousel: 9 } as const;

type Tab = 'queue' | 'ideas' | 'posted';

type SocialStudioProps = {
  sources: SocialSource[];
  sourcesFailed: boolean;
  initialQueue: SocialQueue;
  writable: boolean;
  now: string;
};

const formatDate = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));

const parseHashtags = (value: string) =>
  [...new Set(value.split(/[\s,]+/).map((tag) => tag.replace(/^#/, '').trim()).filter(Boolean))];

function Preview({ post }: { post: SocialPostDraft }) {
  const [slide, setSlide] = useState(0);
  const count = slidesOf(post).length;
  const current = Math.min(slide, count - 1);
  const size = SOCIAL_FORMAT_SIZE[post.format];
  const scale = PREVIEW_WIDTH / size.width;

  return (
    <div className={styles.preview}>
      <div className={styles.frame} style={{ width: PREVIEW_WIDTH, height: size.height * scale }}>
        <div className={styles.scaled} style={{ transform: `scale(${scale})` }}>
          <SocialPost post={post} slide={current} />
        </div>
      </div>
      {count > 1 && (
        <div className={styles.slideNav}>
          <button type="button" onClick={() => setSlide(Math.max(0, current - 1))} disabled={current === 0}>
            ←
          </button>
          <span>
            {current + 1} / {count}
          </span>
          <button
            type="button"
            onClick={() => setSlide(Math.min(count - 1, current + 1))}
            disabled={current === count - 1}
          >
            →
          </button>
        </div>
      )}
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  labels,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly T[];
  labels?: Partial<Record<T, string>>;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      <div className={styles.segmented} role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={option === value}
            data-active={option === value}
            disabled={disabled}
            onClick={() => onChange(option)}
          >
            {labels?.[option] ?? option}
          </button>
        ))}
      </div>
    </div>
  );
}

function PostEditor({
  post,
  onChange,
  locked,
}: {
  post: SocialPostDraft;
  onChange: (post: SocialPostDraft) => void;
  locked: boolean;
}) {
  const limit = MEDIA_LIMIT[post.template];
  const caption = fullCaption(post.caption, post.hashtags);
  const toggleMedia = (index: number) => {
    if (limit === 1) return onChange({ ...post, mediaIndexes: [index] });
    const selected = post.mediaIndexes.includes(index);
    if (selected && post.mediaIndexes.length === 1) return;
    onChange({
      ...post,
      mediaIndexes: selected
        ? post.mediaIndexes.filter((item) => item !== index)
        : [...post.mediaIndexes, index].slice(-limit),
    });
  };

  return (
    <div className={styles.editor}>
      <Segmented
        label="Template"
        value={post.template}
        options={templatesFor(post.source)}
        labels={SOCIAL_TEMPLATE_LABEL}
        onChange={(template) => onChange(switchTemplate(post, template))}
        disabled={locked}
      />
      <div className={styles.row}>
        <Segmented
          label="Format"
          value={post.format}
          options={SOCIAL_FORMATS}
          labels={SOCIAL_FORMAT_LABEL}
          onChange={(format) => onChange({ ...post, format })}
        />
        <Segmented
          label="Theme"
          value={post.theme}
          options={SOCIAL_THEMES}
          onChange={(theme) => onChange({ ...post, theme })}
        />
      </div>

      {post.template !== 'text' && (
        <div className={styles.field}>
          <span className={styles.label}>
            Images {limit > 1 ? `(${post.mediaIndexes.length}/${limit}, click to add or remove, in order)` : ''}
          </span>
          <div className={styles.thumbs}>
            {post.source.media.map((media, index) => {
              const order = post.mediaIndexes.indexOf(index);
              return (
                <button
                  key={`${index}-${media.url}`}
                  type="button"
                  className={styles.thumb}
                  data-selected={order >= 0}
                  onClick={() => toggleMedia(index)}
                  title={media.alt}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- small studio thumbnails */}
                  <img src={media.url} alt="" loading="lazy" />
                  {order >= 0 && limit > 1 && <span>{order + 1}</span>}
                  {media.muxPlaybackId && <em>video</em>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <label className={styles.field}>
        <span className={styles.label}>Headline</span>
        <input value={post.headline} onChange={(event) => onChange({ ...post, headline: event.target.value })} />
      </label>
      {(post.template === 'text' || post.template === 'carousel') && (
        <label className={styles.field}>
          <span className={styles.label}>{post.template === 'text' ? 'Card text' : 'End card text'}</span>
          <textarea
            rows={4}
            value={post.quote}
            onChange={(event) => onChange({ ...post, quote: event.target.value })}
          />
        </label>
      )}
      <label className={styles.field}>
        <span className={styles.label}>Caption</span>
        <textarea
          rows={7}
          value={post.caption}
          onChange={(event) => onChange({ ...post, caption: event.target.value })}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>
          Hashtags ({post.hashtags.length}/{HASHTAG_LIMIT})
        </span>
        <input
          defaultValue={post.hashtags.map((tag) => `#${tag}`).join(' ')}
          key={post.id}
          onBlur={(event) => onChange({ ...post, hashtags: parseHashtags(event.target.value) })}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Alt text</span>
        <input value={post.altText} onChange={(event) => onChange({ ...post, altText: event.target.value })} />
      </label>
      <p className={styles.hint} data-warn={caption.length > CAPTION_LIMIT || post.hashtags.length > HASHTAG_LIMIT}>
        {caption.length} / {CAPTION_LIMIT} characters
      </p>
    </div>
  );
}

function Settings({
  settings,
  writable,
  onSave,
}: {
  settings: SocialScheduleSettings;
  writable: boolean;
  onSave: (settings: SocialScheduleSettings) => void;
}) {
  const [draft, setDraft] = useState(settings);
  const number = (key: 'minPerWeek' | 'maxPerWeek' | 'targetDays' | 'warnDays', label: string) => (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      <input
        type="number"
        min={key === 'minPerWeek' || key === 'maxPerWeek' ? 0.5 : 1}
        step={key === 'minPerWeek' || key === 'maxPerWeek' ? 0.5 : 1}
        value={draft[key]}
        onChange={(event) => setDraft({ ...draft, [key]: Number(event.target.value) })}
        disabled={!writable}
      />
    </label>
  );
  return (
    <details className={styles.settings}>
      <summary>Posting rules</summary>
      <div className={styles.row}>
        {number('minPerWeek', 'At least / week')}
        {number('maxPerWeek', 'At most / week')}
        {number('targetDays', 'Make the queue last (days)')}
        {number('warnDays', 'Warn below (days)')}
        <label className={styles.field}>
          <span className={styles.label}>Time ({draft.timeZone})</span>
          <input
            type="time"
            value={draft.time}
            onChange={(event) => setDraft({ ...draft, time: event.target.value })}
            disabled={!writable}
          />
        </label>
      </div>
      {writable && (
        <button type="button" className={styles.button} onClick={() => onSave(draft)}>
          Save rules
        </button>
      )}
    </details>
  );
}

export default function SocialStudio({
  sources,
  sourcesFailed,
  initialQueue,
  writable,
  now,
}: SocialStudioProps) {
  const [queue, setQueue] = useState(initialQueue);
  const [tab, setTab] = useState<Tab>(initialQueue.items.some((item) => item.status === 'approved') ? 'queue' : 'ideas');
  const [ideas, setIdeas] = useState<Record<string, SocialPostDraft>>({});
  const [edits, setEdits] = useState<Record<string, SocialPostDraft>>({});
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const schedule = useMemo(
    () => planSchedule(queue.items, queue.settings, new Date(now)),
    [queue, now],
  );
  const slotFor = useMemo(
    () => new Map(schedule.slots.map((slot) => [slot.id, slot.at])),
    [schedule],
  );
  const queuedIds = new Set(queue.items.map((item) => item.id));
  const approved = queue.items.filter((item) => item.status === 'approved');
  const done = queue.items.filter((item) => item.status !== 'approved').reverse();

  const run = (action: () => Promise<SocialQueue>, after?: () => void) =>
    startTransition(async () => {
      try {
        setQueue(await action());
        setError(null);
        after?.();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : String(caught));
      }
    });

  const copyCaption = async (post: SocialPostDraft) => {
    await navigator.clipboard.writeText(fullCaption(post.caption, post.hashtags));
    setCopied(post.id);
    window.setTimeout(() => setCopied(null), 1500);
  };

  const ideaFor = (source: SocialSource) => {
    const existing = ideas[source.projectSlug];
    if (existing) return existing;
    const template = templatesFor(source).find((option) => !queuedIds.has(`${source.projectSlug}--${option}`));
    return template ? draftPost(source, template) : null;
  };

  const renderLinks = (post: SocialPostDraft) => (
    <span className={styles.links}>
      {slidesOf(post).map((_, index) => (
        <a
          key={index}
          href={`/dev/social/render?id=${encodeURIComponent(post.id)}&slide=${index}`}
          target="_blank"
          rel="noreferrer"
        >
          {slidesOf(post).length > 1 ? `slide ${index + 1}` : 'full size'}
        </a>
      ))}
    </span>
  );

  const queuedCard = (item: SocialQueueItem, position: number) => {
    const post = edits[item.id] ?? item;
    const dirty = Boolean(edits[item.id]);
    const slot = slotFor.get(item.id);
    return (
      <article key={item.id} className={styles.card}>
        <header className={styles.cardHead}>
          <strong>
            {position + 1}. {item.source.projectTitle}
          </strong>
          <span>{slot ? formatDate(slot, queue.settings.timeZone) : item.status}</span>
        </header>
        <div className={styles.cardBody}>
          <Preview post={post} />
          <PostEditor
            post={post}
            locked
            onChange={(next) => setEdits({ ...edits, [item.id]: next })}
          />
        </div>
        <footer className={styles.cardActions}>
          {writable && (
            <>
              <button
                type="button"
                className={styles.button}
                data-primary
                disabled={!dirty || pending}
                onClick={() =>
                  run(() => saveSocialPost(post), () => {
                    const { [item.id]: _saved, ...rest } = edits;
                    setEdits(rest);
                  })
                }
              >
                Save changes
              </button>
              <button type="button" className={styles.button} disabled={pending || position === 0} onClick={() => run(() => moveSocialPost(item.id, -1))}>
                Earlier
              </button>
              <button type="button" className={styles.button} disabled={pending || position === approved.length - 1} onClick={() => run(() => moveSocialPost(item.id, 1))}>
                Later
              </button>
              <button type="button" className={styles.button} disabled={pending} onClick={() => run(() => markSocialPostPublished(item.id))}>
                Mark posted
              </button>
              <button type="button" className={styles.button} disabled={pending} onClick={() => run(() => removeSocialPost(item.id))}>
                Remove
              </button>
            </>
          )}
          <button type="button" className={styles.button} onClick={() => copyCaption(post)}>
            {copied === post.id ? 'Copied' : 'Copy caption'}
          </button>
          {renderLinks(post)}
        </footer>
      </article>
    );
  };

  const ideaCards = sources
    .map((source) => ({ source, post: ideaFor(source) }))
    .filter((entry): entry is { source: SocialSource; post: SocialPostDraft } => Boolean(entry.post));

  return (
    <div className={styles.studio}>
      <header className={styles.top}>
        <h1>Social studio</h1>
        <p className={styles.summary} data-warn={schedule.low}>
          {schedule.pending === 0
            ? 'The queue is empty. Approve a few ideas to start posting.'
            : `${schedule.pending} queued · ${schedule.perWeek} a week (every ${schedule.intervalDays} days) · lasts ${schedule.daysCovered} ${schedule.daysCovered === 1 ? 'day' : 'days'}, until ${formatDate(schedule.runsOutAt ?? now, queue.settings.timeZone)}`}
          {schedule.low && schedule.pending > 0 ? ' · running low, add more posts' : ''}
        </p>
        {!writable && (
          <p className={styles.note}>
            Read-only preview. Approve and edit posts in <code>pnpm dev</code>: the queue is
            content/social/queue.json in the repo.
          </p>
        )}
        {sourcesFailed && <p className={styles.note} data-warn>Could not load the projects from Storyblok.</p>}
        {error && <p className={styles.note} data-warn>{error}</p>}
        <nav className={styles.tabs}>
          {(
            [
              ['queue', `Queue (${approved.length})`],
              ['ideas', `Ideas (${ideaCards.length})`],
              ['posted', `Posted (${done.length})`],
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" data-active={tab === value} onClick={() => setTab(value)}>
              {label}
            </button>
          ))}
        </nav>
        <Settings
          key={JSON.stringify(queue.settings)}
          settings={queue.settings}
          writable={writable}
          onSave={(settings) => run(() => saveSocialSettings(settings))}
        />
      </header>

      {tab === 'queue' && (
        <section className={styles.list}>
          {approved.length === 0 && <p className={styles.note}>Nothing queued yet.</p>}
          {approved.map(queuedCard)}
        </section>
      )}

      {tab === 'ideas' && (
        <section className={styles.list}>
          {ideaCards.length === 0 && <p className={styles.note}>No ideas left: every project template is queued.</p>}
          {ideaCards.map(({ source, post }) => (
            <article key={source.projectSlug} className={styles.card}>
              <header className={styles.cardHead}>
                <strong>{source.projectTitle}</strong>
                <span>
                  {[source.year, `${source.media.length} images`].filter(Boolean).join(' · ')}
                  {queue.items
                    .filter((item) => item.source.projectSlug === source.projectSlug)
                    .map((item) => ` · ${SOCIAL_TEMPLATE_LABEL[item.template]} ${item.status === 'approved' ? 'queued' : item.status}`)
                    .join('')}
                </span>
              </header>
              <div className={styles.cardBody}>
                <Preview post={post} />
                <PostEditor
                  post={post}
                  locked={false}
                  onChange={(next) => setIdeas({ ...ideas, [source.projectSlug]: next })}
                />
              </div>
              <footer className={styles.cardActions}>
                {writable && (
                  <button
                    type="button"
                    className={styles.button}
                    data-primary
                    disabled={pending || queuedIds.has(post.id)}
                    onClick={() =>
                      run(() => saveSocialPost(post), () => {
                        const { [source.projectSlug]: _approved, ...rest } = ideas;
                        setIdeas(rest);
                      })
                    }
                  >
                    {queuedIds.has(post.id) ? 'Already queued' : 'Approve to queue'}
                  </button>
                )}
                <button type="button" className={styles.button} onClick={() => copyCaption(post)}>
                  {copied === post.id ? 'Copied' : 'Copy caption'}
                </button>
                {renderLinks(post)}
              </footer>
            </article>
          ))}
        </section>
      )}

      {tab === 'posted' && (
        <section className={styles.list}>
          {done.length === 0 && <p className={styles.note}>Nothing posted yet.</p>}
          {done.map((item) => (
            <article key={item.id} className={styles.card}>
              <header className={styles.cardHead}>
                <strong>{item.source.projectTitle}</strong>
                <span>
                  {item.status}
                  {item.publishedAt ? ` · ${formatDate(item.publishedAt, queue.settings.timeZone)}` : ''}
                  {item.error ? ` · ${item.error}` : ''}
                </span>
              </header>
              <div className={styles.cardBody}>
                <Preview post={item} />
                <pre className={styles.caption}>{fullCaption(item.caption, item.hashtags)}</pre>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
