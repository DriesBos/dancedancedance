/* eslint-disable @next/next/no-img-element -- posts are exported pixel for pixel; next/image would resize */
import { slidesOf } from '@/lib/social/drafts';
import { SOCIAL_FORMAT_SIZE, type SocialMedia, type SocialPostDraft } from '@/lib/social/types';
import styles from './SocialPost.module.sass';

// One slide of a post, drawn at Instagram's pixel size (1080 wide). The
// studio scales it down for the preview; the render route shows it 1:1 for
// the export. Templates: cover, carousel (cover, images, end card), text
// card and grid.

type SocialPostProps = {
  post: SocialPostDraft;
  slide?: number;
};

const Media = ({ media, fit = 'cover' }: { media: SocialMedia | null; fit?: 'cover' | 'contain' }) =>
  media ? (
    <img
      className={styles.media}
      data-fit={fit}
      src={media.url}
      alt={media.alt}
      width={media.width}
      height={media.height}
      decoding="sync"
      loading="eager"
    />
  ) : (
    <div className={styles.media} data-empty />
  );

const Site = () => <span>driesbos.com</span>;

export default function SocialPost({ post, slide = 0 }: SocialPostProps) {
  const slides = slidesOf(post);
  const index = Math.min(Math.max(0, slide), slides.length - 1);
  const current = slides[index] ?? { kind: 'cover' as const, media: null };
  const size = SOCIAL_FORMAT_SIZE[post.format];
  const { source } = post;
  const meta = [source.category.slice(0, 2).join(', '), source.year].filter(Boolean).join(' · ');
  const counter = slides.length > 1 ? `${index + 1}/${slides.length}` : null;

  let body: React.ReactNode;
  switch (current.kind) {
    case 'cover':
      body = (
        <div className={styles.blok} data-grow>
          <Media media={current.media} />
          <div className={styles.bar}>
            <h1 className={styles.headline}>{post.headline}</h1>
            <div className={styles.meta}>
              <span>{meta}</span>
              {counter ? <span>Swipe →</span> : <Site />}
            </div>
          </div>
        </div>
      );
      break;
    case 'image':
      body = (
        <div className={styles.blok} data-grow>
          <Media media={current.media} fit="contain" />
          <div className={`${styles.bar} ${styles.barSmall}`}>
            <div className={styles.meta}>
              <span>{post.headline}</span>
              <span>{counter}</span>
            </div>
          </div>
        </div>
      );
      break;
    case 'grid':
      body = (
        <>
          <div className={styles.grid}>
            {current.media.map((media, index) => (
              <div key={`${index}-${media.url}`} className={styles.blok}>
                <Media media={media} />
              </div>
            ))}
          </div>
          <div className={`${styles.blok} ${styles.bar}`}>
            <h1 className={styles.headline}>{post.headline}</h1>
            <div className={styles.meta}>
              <span>{meta}</span>
              <Site />
            </div>
          </div>
        </>
      );
      break;
    case 'text':
    case 'end':
      body = (
        <div className={`${styles.blok} ${styles.textCard}`} data-grow>
          <div className={styles.meta}>
            <span>{post.headline}</span>
            <span>{counter ?? source.year}</span>
          </div>
          <p className={styles.quote} data-length={post.quote.length > 220 ? 'long' : undefined}>
            {post.quote}
          </p>
          <div className={styles.meta}>
            <span>{current.kind === 'end' ? 'Full project' : meta}</span>
            <span>driesbos.com/projects/{source.projectSlug}</span>
          </div>
        </div>
      );
      break;
  }

  return (
    <div
      className={styles.post}
      data-social-post
      data-format={post.format}
      data-theme={post.theme}
      data-template={post.template}
      style={{ width: size.width, height: size.height }}
    >
      {body}
    </div>
  );
}
