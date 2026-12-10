'use client';

import { useEffect, useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { usePathname } from 'next/navigation';
import { gsap } from '@/lib/gsap';
import { useStore } from '@/store/store';

gsap.registerPlugin(ScrollTrigger);
// iOS fires resize whenever its toolbar collapses or expands mid-scroll. Don't
// let ScrollTrigger refresh (and re-measure everything) for that.
ScrollTrigger.config({ ignoreMobileResize: true });

const STACK_Z = '--stack-z';
const STACK_SCRUB_SECONDS = 0.8;
// Size changes come in bursts (the fullscreen layout transition resizes the
// page every frame for .66s). Rebuild once the burst has gone quiet.
const RESIZE_SETTLE_MS = 150;
// Slightly longer than --transition-layout-duration (.66s).
const LAYOUT_TRANSITION_MS = 720;
const PROJECT_ITEM_STACK_MEDIA_QUERY =
  '(orientation: portrait) and (pointer: coarse)';

const isStackTimelinePath = (pathname: string | null) =>
  pathname === '/' ||
  pathname === '/about' ||
  pathname === '/tools' ||
  pathname?.startsWith('/projects/') === true;

const getParticipants = (pathname: string | null) => {
  const page = document.querySelector<HTMLElement>(
    pathname?.startsWith('/projects/') ? '.page-Project' : '.page-General',
  );

  if (!page) return [];

  if (pathname === '/') {
    if (window.matchMedia(PROJECT_ITEM_STACK_MEDIA_QUERY).matches) {
      return Array.from(
        page.querySelectorAll<HTMLElement>(
          ':scope > .blok-Intro, :scope > .blok-Filter, :scope > .blok-ProjectList > .blok-Project[data-project-list-stack-item="true"]',
        ),
      );
    }

    return Array.from(
      page.querySelectorAll<HTMLElement>(
        ':scope > .blok-Intro, :scope > .blok-Filter, :scope > .blok-ProjectList',
      ),
    );
  }

  return Array.from(
    page.querySelectorAll<HTMLElement>(
      ':scope > .blok[data-stack-item="true"]',
    ),
  );
};

const clearParticipant = (participant: HTMLElement) => {
  participant.removeAttribute('data-stack-timeline');
  participant.style.removeProperty('translate');
  participant.style.removeProperty(STACK_Z);
};

const clearAssignments = (main: HTMLElement) => {
  main
    .querySelectorAll<HTMLElement>('[data-stack-timeline="true"]')
    .forEach(clearParticipant);
};

const clearTimeline = (main: HTMLElement | null) => {
  if (!main) return;

  main.removeAttribute('data-stack-timeline-ready');
  main.removeAttribute('data-stack-settling');
  clearAssignments(main);
};

// Stacking order only: no measuring, no GSAP. Used while the fullscreen
// layout transition runs, so the top panels stay behind the preceding blok
// without paying for a timeline build on the transition's first frame.
const assignStackOrder = (pathname: string | null) => {
  const main = document.querySelector<HTMLElement>('main.main');
  if (!main || !isStackTimelinePath(pathname)) return;

  clearAssignments(main);

  const participants = getParticipants(pathname);
  if (participants.length === 0) return;

  main.dataset.stackTimelineReady = 'true';
  participants.forEach((participant, index) => {
    participant.dataset.stackTimeline = 'true';
    participant.style.setProperty(STACK_Z, String(participants.length - index));
  });
};

const setupTimeline = (
  pathname: string | null,
  initialProgress?: number,
) => {
  const main = document.querySelector<HTMLElement>('main.main');
  if (!main || !isStackTimelinePath(pathname)) return null;

  clearAssignments(main);

  const participants = getParticipants(pathname);
  if (participants.length === 0) {
    main.removeAttribute('data-stack-timeline-ready');
    return null;
  }

  // The ready state removes the legacy footer margin. Measure the actual
  // experiment geometry so recalculation cannot alternate between two heights.
  main.dataset.stackTimelineReady = 'true';
  const maxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight,
  );
  if (maxScroll === 0) {
    main.removeAttribute('data-stack-timeline-ready');
    return null;
  }

  const startPx = Math.min(window.innerHeight * 0.2, maxScroll * 0.08);
  const availableRange = maxScroll - startPx;
  const weights = participants.map((participant) =>
    Math.max(1, participant.getBoundingClientRect().height),
  );
  const weightTotal = weights.reduce((total, weight) => total + weight, 0);
  const lift =
    document.querySelector<HTMLElement>('.blok-Head')?.getBoundingClientRect()
      .height ?? 0;
  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: document.documentElement,
      start: 0,
      end: 'max',
      scrub: STACK_SCRUB_SECONDS,
    },
  });
  const duration = { progress: 0 };
  const appliers: Array<() => void> = [];
  let rangeStart = startPx;

  timeline.to(duration, { progress: 1, duration: maxScroll }, 0);

  participants.forEach((participant, index) => {
    const rangeEnd =
      index === participants.length - 1
        ? maxScroll
        : rangeStart + (availableRange * (weights[index] ?? 1)) / weightTotal;

    participant.dataset.stackTimeline = 'true';
    participant.style.setProperty(STACK_Z, String(participants.length - index));
    // Tween a plain value and write `translate` straight onto the blok. An
    // inherited custom property (the old --stack-lift) made Safari restyle
    // every descendant each frame; `translate` is composite-only. It is a
    // separate channel from the entrance keyframe's `transform`, and inline
    // !important keeps it ahead of GSAP's own `translate: none` write.
    const state = { lift: 0 };
    const apply = () =>
      participant.style.setProperty(
        'translate',
        `0 ${state.lift.toFixed(2)}px`,
        'important',
      );
    appliers.push(apply);
    timeline.to(
      state,
      { lift: -lift, duration: rangeEnd - rangeStart, onUpdate: apply },
      rangeStart,
    );

    rangeStart = rangeEnd;
  });

  if (initialProgress !== undefined) {
    timeline.progress(initialProgress, true);
  }
  // progress(_, true) suppresses onUpdate, so paint the current state once.
  appliers.forEach((apply) => apply());

  return timeline;
};

/**
 * Runs one weighted stack timeline across every participating blok.
 */
const StackTimelineBehavior = () => {
  const pathname = usePathname();
  const fullscreen = useStore((state) => state.fullscreen);
  const frameRef = useRef<number | null>(null);
  const previousFullscreenRef = useRef<boolean | null>(null);

  useEffect(() => {
    const main = document.querySelector<HTMLElement>('main.main');
    const leftFullscreen = previousFullscreenRef.current === true && !fullscreen;
    previousFullscreenRef.current = fullscreen;
    if (!main || fullscreen || !isStackTimelinePath(pathname)) {
      clearTimeline(main);
      return;
    }

    let cancelled = false;
    let settleTimeout: number | null = null;
    let resizeTimeout: number | null = null;

    // Leaving fullscreen: the bloks resize every frame of the layout
    // transition. For that window, drop their `will-change` layers so the GPU
    // doesn't re-rasterise each one per frame (see _state.sass), and hold
    // every timeline build. One build runs when the transition has finished,
    // in the same frame that hands the layers back.
    let settling = leftFullscreen;
    let timeline: ReturnType<typeof gsap.timeline> | null = null;

    const killTimeline = () => {
      timeline?.scrollTrigger?.kill();
      timeline?.kill();
      timeline = null;
    };

    const refresh = () => {
      if (settling || frameRef.current !== null) return;
      frameRef.current = window.requestAnimationFrame(() => {
        frameRef.current = null;
        if (cancelled) return;
        main.removeAttribute('data-stack-settling');
        const progress = timeline?.progress();
        killTimeline();
        timeline = setupTimeline(pathname, progress);
      });
    };

    const page = document.querySelector<HTMLElement>(
      '.page-General, .page-Project',
    );
    const projectList = page?.querySelector<HTMLElement>(
      ':scope > .blok-ProjectList',
    );
    const refreshWhenSettled = () => {
      if (resizeTimeout !== null) window.clearTimeout(resizeTimeout);
      resizeTimeout = window.setTimeout(() => {
        resizeTimeout = null;
        refresh();
      }, RESIZE_SETTLE_MS);
    };
    const resizeObserver = new ResizeObserver(refreshWhenSettled);
    const projectListObserver = new MutationObserver(refresh);
    const projectItemMediaQuery = window.matchMedia(
      PROJECT_ITEM_STACK_MEDIA_QUERY,
    );
    if (page) resizeObserver.observe(page);
    if (projectList) {
      projectListObserver.observe(projectList, { childList: true });
    }

    // Only rebuild on width changes: height-only resizes are the iOS toolbar.
    let lastWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      refresh();
    };

    window.addEventListener('resize', onResize);
    projectItemMediaQuery.addEventListener('change', refresh);
    document.fonts?.ready.then(refresh);
    if (settling) {
      main.dataset.stackSettling = 'true';
      assignStackOrder(pathname);
      settleTimeout = window.setTimeout(() => {
        settleTimeout = null;
        settling = false;
        // The transition's own resize burst is covered by this build.
        if (resizeTimeout !== null) {
          window.clearTimeout(resizeTimeout);
          resizeTimeout = null;
        }
        refresh();
      }, LAYOUT_TRANSITION_MS);
    } else {
      refresh();
    }

    return () => {
      cancelled = true;
      resizeObserver.disconnect();
      projectListObserver.disconnect();
      window.removeEventListener('resize', onResize);
      projectItemMediaQuery.removeEventListener('change', refresh);
      killTimeline();
      if (settleTimeout !== null) window.clearTimeout(settleTimeout);
      if (resizeTimeout !== null) window.clearTimeout(resizeTimeout);
      main.removeAttribute('data-stack-settling');
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [fullscreen, pathname]);

  return null;
};

export default StackTimelineBehavior;
