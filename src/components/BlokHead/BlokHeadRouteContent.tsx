'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ColorBurstText from '@/components/ColorBurstTypography/ColorBurstText';
import Row from '@/components/Row';
import InlineWordSwapText from '@/components/InlineWordSwapText';
import IconAbout from '@/components/Icons/IconAbout';
import IconArrow from '@/components/Icons/IconArrow';
import IconArrowLong from '@/components/Icons/IconArrowLong';
import IconClose from '@/components/Icons/IconClose';
import IconFullscreen from '@/components/Icons/IconFullscreen';
import IconLinkOutside from '@/components/Icons/IconLinkOutside';
import IconMail from '@/components/Icons/IconMail';
import { getSafeExternalHref } from '@/lib/safe-url';
import { TOOLS } from '@/lib/tools';
import { vibrate } from '@/lib/vibration';
import styles from './BlokHead.module.sass';

interface Props {
  projects: Array<{
    slug: string;
    external_link?: { cached_url: string };
  }>;
  themeLabel: string;
  fullscreen: boolean;
  fullscreenLabel: string;
  isThemeSpinning: boolean;
  isAboutMixedHovered: boolean;
  onAboutMixedHoverChange: (value: boolean) => void;
  onCycleTheme: () => void;
  onToggleFullscreen: () => void;
}

const TITLE_SWAP_DURATION_SECONDS = 4.8;

const BlokHeadRouteContent = ({
  projects,
  themeLabel,
  fullscreen,
  fullscreenLabel,
  isThemeSpinning,
  isAboutMixedHovered,
  onAboutMixedHoverChange,
  onCycleTheme,
  onToggleFullscreen,
}: Props) => {
  const path = usePathname();
  const currentPath = path || '/';
  const router = useRouter();
  const titleViewportRef = useRef<HTMLDivElement>(null);
  const titleMeasureRef = useRef<HTMLSpanElement>(null);
  const [isTitleOverflowing, setIsTitleOverflowing] = useState(false);
  const projectSlugs = useMemo(
    () => projects.map((project) => project.slug),
    [projects],
  );
  const toolSlugs = useMemo(() => TOOLS.map((tool) => tool.slug as string), []);

  const currentSlug = useMemo(
    () => currentPath.split('/')[2] || '',
    [currentPath],
  );

  const pathName = useMemo(() => {
    const route = currentPath.split('/')[1];
    if (route === 'about' || route === 'projects') {
      return route;
    }
    // The /tools index has a close; a tool page has the project header.
    if (route === 'tools') {
      return currentPath.split('/')[2] ? 'tool' : 'tools';
    }
    return 'home';
  }, [currentPath]);

  // Projects and tools both step through their own list with previous/next.
  const isTool = pathName === 'tool';
  const hasSequence = pathName === 'projects' || isTool;
  const sequenceSlugs = isTool ? toolSlugs : projectSlugs;
  const sequenceBase = isTool ? '/tools' : '/projects';
  const itemLabel = isTool ? 'tool' : 'project';

  const currentProjectIndex = useMemo(() => {
    if (sequenceSlugs.length === 0 || !currentSlug) return -1;
    return sequenceSlugs.indexOf(currentSlug);
  }, [sequenceSlugs, currentSlug]);

  const prevProjectSlug = useMemo(() => {
    if (currentProjectIndex <= 0) return null;
    return sequenceSlugs[currentProjectIndex - 1] ?? null;
  }, [sequenceSlugs, currentProjectIndex]);

  const nextProjectSlug = useMemo(() => {
    if (
      currentProjectIndex === -1 ||
      currentProjectIndex >= sequenceSlugs.length - 1
    ) {
      return null;
    }
    return sequenceSlugs[currentProjectIndex + 1] ?? null;
  }, [sequenceSlugs, currentProjectIndex]);

  const prevProjectHref = prevProjectSlug ? `${sequenceBase}/${prevProjectSlug}` : null;
  const nextProjectHref = nextProjectSlug ? `${sequenceBase}/${nextProjectSlug}` : null;
  const hasPrev = !!prevProjectHref;
  const hasNext = !!nextProjectHref;

  const projectName = useMemo(() => {
    if (!currentSlug) return '';
    if (isTool) return TOOLS.find((tool) => tool.slug === currentSlug)?.name ?? '';
    return currentSlug
      .replace(/-/g, ' ')
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  }, [currentSlug, isTool]);

  const titleText = useMemo(() => {
    if (hasSequence) {
      return projectName ? `Dries Bos & ${projectName}` : 'Dries Bos';
    }
    return 'Dries Bos — Creative Developer';
  }, [hasSequence, projectName]);

  const titleTokenFormat = hasSequence ? 'ampersand' : 'emdash';
  const shouldSwapTitleText = isTitleOverflowing
    ? titleTokenFormat === 'ampersand'
      ? titleText.includes('&')
      : titleText.includes('—')
    : false;

  const externalLink = useMemo(() => {
    if (pathName !== 'projects' || !currentSlug) {
      return undefined;
    }
    return projects.find((project) => project.slug === currentSlug)
      ?.external_link;
  }, [pathName, projects, currentSlug]);
  const externalHref = getSafeExternalHref(externalLink?.cached_url);

  const clickNext = useCallback(() => {
    if (!nextProjectHref) return false;
    router.push(nextProjectHref);
    return true;
  }, [router, nextProjectHref]);

  const clickPrev = useCallback(() => {
    if (!prevProjectHref) return false;
    router.push(prevProjectHref);
    return true;
  }, [router, prevProjectHref]);

  useEffect(() => {
    const viewport = titleViewportRef.current;
    const measure = titleMeasureRef.current;
    if (!viewport || !measure) return;

    const main = document.querySelector<HTMLElement>('main');
    let active = true;
    let rafId: number | null = null;
    let resizeTimerId: number | null = null;

    const updateOverflow = () => {
      const overflow = measure.scrollWidth - viewport.clientWidth > 1;
      setIsTitleOverflowing((previous) =>
        previous === overflow ? previous : overflow,
      );
    };

    const scheduleMeasure = () => {
      if (!active) return;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateOverflow();
      });
    };

    const handleResize = () => {
      if (resizeTimerId !== null) {
        window.clearTimeout(resizeTimerId);
      }
      resizeTimerId = window.setTimeout(() => {
        resizeTimerId = null;
        scheduleMeasure();
      }, 100);
    };

    const handleMainTransitionEnd = (event: TransitionEvent) => {
      if (event.target === main && event.propertyName === 'max-width') {
        scheduleMeasure();
      }
    };

    scheduleMeasure();
    document.fonts?.ready.then(scheduleMeasure).catch(() => {});
    main?.addEventListener('transitionend', handleMainTransitionEnd);
    window.addEventListener('resize', handleResize);

    return () => {
      active = false;
      main?.removeEventListener('transitionend', handleMainTransitionEnd);
      window.removeEventListener('resize', handleResize);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      if (resizeTimerId !== null) {
        window.clearTimeout(resizeTimerId);
      }
    };
  }, [titleText]);

  useEffect(() => {
    if (pathName !== 'projects') return;
    const main = document.querySelector('main');
    if (!(main instanceof HTMLElement)) return;

    const SWIPE_X_THRESHOLD = 56;
    const SWIPE_Y_THRESHOLD = 56;
    let startX: number | null = null;
    let startY: number | null = null;
    let activePointerId: number | null = null;

    const maybeHandleSwipe = (endX: number, endY: number) => {
      if (startX === null || startY === null) return;

      const deltaX = endX - startX;
      const deltaY = endY - startY;
      startX = null;
      startY = null;

      if (Math.abs(deltaX) < SWIPE_X_THRESHOLD) return;
      if (Math.abs(deltaY) > SWIPE_Y_THRESHOLD) return;
      if (Math.abs(deltaX) <= Math.abs(deltaY)) return;

      if (deltaX < 0) {
        if (clickNext()) {
          vibrate();
        }
        return;
      }
      if (clickPrev()) {
        vibrate();
      }
    };

    if (typeof window.PointerEvent === 'function') {
      const onPointerDown = (e: PointerEvent) => {
        if (e.pointerType !== 'touch') return;
        activePointerId = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
      };

      const onPointerUp = (e: PointerEvent) => {
        if (activePointerId !== e.pointerId) return;
        activePointerId = null;
        maybeHandleSwipe(e.clientX, e.clientY);
      };

      const onPointerCancel = (e: PointerEvent) => {
        if (activePointerId !== e.pointerId) return;
        activePointerId = null;
        startX = null;
        startY = null;
      };

      main.addEventListener('pointerdown', onPointerDown, { passive: true });
      main.addEventListener('pointerup', onPointerUp, { passive: true });
      main.addEventListener('pointercancel', onPointerCancel, { passive: true });
      return () => {
        main.removeEventListener('pointerdown', onPointerDown);
        main.removeEventListener('pointerup', onPointerUp);
        main.removeEventListener('pointercancel', onPointerCancel);
      };
    }

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.changedTouches[0];
      if (!touch) return;
      startX = touch.clientX;
      startY = touch.clientY;
    };

    const onTouchEnd = (e: TouchEvent) => {
      const touch = e.changedTouches[0];
      if (!touch) return;
      maybeHandleSwipe(touch.clientX, touch.clientY);
    };

    const onTouchCancel = () => {
      startX = null;
      startY = null;
    };

    main.addEventListener('touchstart', onTouchStart, { passive: true });
    main.addEventListener('touchend', onTouchEnd, { passive: true });
    main.addEventListener('touchcancel', onTouchCancel, { passive: true });
    return () => {
      main.removeEventListener('touchstart', onTouchStart);
      main.removeEventListener('touchend', onTouchEnd);
      main.removeEventListener('touchcancel', onTouchCancel);
    };
  }, [pathName, clickNext, clickPrev]);

  useEffect(() => {
    if (!hasSequence) return;

    if (prevProjectHref) {
      router.prefetch(prevProjectHref);
    }
    if (nextProjectHref) {
      router.prefetch(nextProjectHref);
    }
  }, [router, hasSequence, prevProjectHref, nextProjectHref]);

  // On a tool page: did the visitor last press inside the tool?
  const toolEngagedRef = useRef(false);
  useEffect(() => {
    toolEngagedRef.current = false;
    if (!isTool) return;
    const onDown = (event: PointerEvent) => {
      toolEngagedRef.current =
        event.target instanceof Element && !!event.target.closest('.page-Tool');
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [isTool, currentPath]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      const inField =
        target instanceof HTMLElement &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);

      if (e.key === 'Escape') {
        if (isTool) {
          if (e.defaultPrevented) return;
          // Escape steps out one level at a time: first out of a focused
          // field or slider, or out of the tool after a press inside it;
          // the next Escape goes to the tool overview.
          if (inField) {
            target.blur();
            return;
          }
          if (toolEngagedRef.current) {
            toolEngagedRef.current = false;
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
            return;
          }
          router.push('/tools');
          return;
        }
        // Elsewhere Escape always returns home, even with focus in an input
        // (search/newsletter): the global "exit" gesture. The tool overview
        // is one step below home, so it goes there too.
        router.push('/');
        return;
      }

      if (isTool) {
        // The keys belong to the tool after a press inside it (Tsunagi moves
        // its shape with the arrows), and always to sliders and text fields.
        if (toolEngagedRef.current || inField) return;
        if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      }

      if (hasSequence) {
        if (e.key === 'ArrowLeft' && prevProjectHref) {
          router.push(prevProjectHref);
        } else if (e.key === 'ArrowRight' && nextProjectHref) {
          router.push(nextProjectHref);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [router, isTool, hasSequence, prevProjectHref, nextProjectHref]);

  return (
    <Row className={styles.row}>
      <div className={`column column-Title ${styles.title}`}>
        <div ref={titleViewportRef} className={styles.titleMarqueeViewport}>
          <Link
            href="/"
            prefetch={true}
            className={`cursorInteract ${styles.titleMarqueeTrack}`}
          >
            {shouldSwapTitleText ? (
              <InlineWordSwapText
                text={titleText}
                keyPrefix={`head-title-${pathName || 'home'}`}
                tokenFormat={titleTokenFormat}
                durationSeconds={TITLE_SWAP_DURATION_SECONDS}
              />
            ) : hasSequence ? (
              <ColorBurstText>{titleText}</ColorBurstText>
            ) : (
              <>
                <ColorBurstText>Dries Bos —</ColorBurstText>
                <span className={styles.timedTitle} data-color-burst-timed>
                  <ColorBurstText> Creative Developer</ColorBurstText>
                </span>
              </>
            )}
          </Link>
          <span
            ref={titleMeasureRef}
            className={styles.titleMeasure}
            aria-hidden="true"
          >
            {titleText}
          </span>
        </div>
      </div>

      <div className="column column-Icons">
        {pathName === 'home' && (
          <>
            <button
              type="button"
              className={`icon cursorMagnetic ${styles.themeButton}`}
              onClick={onCycleTheme}
              aria-label={`Cycle theme. Current theme: ${themeLabel}`}
              title={`Theme: ${themeLabel}`}
            >
              <span
                className={`${styles.themeCycle} ${
                  isThemeSpinning ? styles.themeCycleSpinning : ''
                }`}
              />
            </button>
            <button
              type="button"
              className={`icon cursorMagnetic ${styles.layoutButton}`}
              onClick={onToggleFullscreen}
              aria-label={`Toggle fullscreen. Fullscreen is ${fullscreenLabel.toLowerCase()}`}
              title={`Fullscreen: ${fullscreenLabel.toUpperCase()}`}
            >
              <span className={styles.layoutIconWrap}>
                <span className={styles.layoutIcon} data-active={!fullscreen}>
                  <IconFullscreen active={!fullscreen} />
                </span>
              </span>
            </button>
            <Link
              href="/about"
              prefetch={true}
              className="icon cursorMagnetic"
              aria-label="About (mixed animation test)"
              onMouseEnter={() => onAboutMixedHoverChange(true)}
              onMouseLeave={() => onAboutMixedHoverChange(false)}
              onFocus={() => onAboutMixedHoverChange(true)}
              onBlur={() => onAboutMixedHoverChange(false)}
              title="About"
            >
              <IconAbout variant="mixed" animate={isAboutMixedHovered} />
            </Link>
          </>
        )}
        {pathName === 'tools' && (
          <Link href="/" prefetch={true} className="icon cursorMagnetic" aria-label="Close and go home">
            <IconClose />
          </Link>
        )}
        {pathName === 'about' && (
          <>
            <div
              className="icon cursorMessage desktop"
              data-cursor-message="Let's talk"
            >
              <Link href="mailto:hello@driesbos.com?subject=Let's Make Internet">
                <IconMail />
              </Link>
            </div>
            <Link href="/" prefetch={true} className="icon cursorMagnetic" aria-label="Close and go home">
              <IconClose />
            </Link>
          </>
        )}
        {hasSequence && (
          <>
            {!isTool && externalHref && (
              <a
                href={externalHref}
                target="_blank"
                rel="noopener noreferrer"
                className="icon cursorMagnetic desktop"
                data-external-link="true"
                aria-label="Visit project website"
              >
                <IconLinkOutside />
              </a>
            )}
            <div className="column-Icons_NextPrev">
              <button
                type="button"
                onClick={() => void clickPrev()}
                disabled={!hasPrev}
                aria-label={`Previous ${itemLabel}`}
                className={`${
                  hasPrev ? 'active' : 'disabled'
                } icon icon-Wide icon-Rotate headerDesktop cursorMagnetic`}
              >
                <IconArrowLong />
              </button>
              <button
                type="button"
                onClick={() => void clickPrev()}
                disabled={!hasPrev}
                aria-label={`Previous ${itemLabel}`}
                className={`${
                  hasPrev ? 'active' : 'disabled'
                } icon icon-Rotate headerMobile cursorMagnetic`}
              >
                <IconArrow />
              </button>
              <div className="projectNumber headerDesktop">
                <ColorBurstText>
                  {`${currentProjectIndex + 1}/${sequenceSlugs.length}`}
                </ColorBurstText>
              </div>
              <button
                type="button"
                onClick={() => void clickNext()}
                disabled={!hasNext}
                aria-label={`Next ${itemLabel}`}
                className={`${
                  hasNext ? 'active' : 'disabled'
                } icon icon-Wide headerDesktop cursorMagnetic`}
              >
                <IconArrowLong />
              </button>
              <button
                type="button"
                onClick={() => void clickNext()}
                disabled={!hasNext}
                aria-label={`Next ${itemLabel}`}
                className={`${
                  hasNext ? 'active' : 'disabled'
                } icon headerMobile cursorMagnetic`}
              >
                <IconArrow />
              </button>
            </div>
            <Link
              href={isTool ? '/tools' : '/'}
              prefetch={true}
              className="icon cursorMagnetic"
              aria-label={isTool ? 'Close and go to the tools' : 'Close and go home'}
            >
              <IconClose />
            </Link>
          </>
        )}
      </div>
    </Row>
  );
};

export default BlokHeadRouteContent;
