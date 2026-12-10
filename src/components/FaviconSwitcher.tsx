'use client';

import { useEffect, useMemo } from 'react';
import { useStore } from '@/store/store';
import { ICON_ABOUT_FRAME_PATHS } from '@/components/Icons/IconAbout';

const MIXED_FAVICON_FRAMES: Array<keyof typeof ICON_ABOUT_FRAME_PATHS> = [
  'default',
  'leftArmRightLeg',
  'default',
  'rightArmLeftLeg',
  'default',
  'rightLeg',
  'default',
  'leftLeg',
];

const FAVICON_FRAME_DURATION_MS = 500;
// Phones show no favicon while the page is open, so don't run the timer there.
const NO_FAVICON_MEDIA_QUERY = '(pointer: coarse) and (max-width: 770px)';

const getOrCreateFaviconLink = (rel: 'icon' | 'shortcut icon') => {
  const existing = document.querySelector<HTMLLinkElement>(
    `link[rel='${rel}'][data-favicon-switcher='true']`,
  );
  if (existing) return existing;

  const link = document.createElement('link');
  link.rel = rel;
  link.type = 'image/svg+xml';
  link.setAttribute('data-favicon-switcher', 'true');
  document.head.appendChild(link);
  return link;
};

export default function FaviconSwitcher() {
  const theme = useStore((state) => state.theme);

  const themeColor = useMemo(() => {
    switch (theme) {
      case 'LIGHT':
        return '#000000';
      case 'DARK':
        return '#FFFFFF';
      case 'NIGHT':
        return '#FF0000';
      default:
        return '#000000';
    }
  }, [theme]);

  useEffect(() => {
    const iconLink = getOrCreateFaviconLink('icon');
    const shortcutLink = getOrCreateFaviconLink('shortcut icon');

    // The metadata icons are <link>s that React owns. Never remove them:
    // React crashes ("parentNode.removeChild") when it later unmounts a node
    // that is already gone. Switch them off with media instead, and keep our
    // links last in <head> so the browser picks them.
    const silenceUnmanagedFavicons = () => {
      document
        .querySelectorAll<HTMLLinkElement>(
          "link[rel='icon']:not([data-favicon-switcher='true']), link[rel='shortcut icon']:not([data-favicon-switcher='true'])",
        )
        .forEach((link) => {
          if (link.media !== 'not all') link.media = 'not all';
        });
      if (document.head.lastElementChild !== shortcutLink) {
        document.head.append(iconLink, shortcutLink);
      }
    };
    silenceUnmanagedFavicons();
    const headObserver = new MutationObserver(silenceUnmanagedFavicons);
    headObserver.observe(document.head, { childList: true });

    let frameIndex = 0;

    const renderFrame = () => {
      const frameKey = MIXED_FAVICON_FRAMES[frameIndex] ?? 'default';
      const framePath =
        ICON_ABOUT_FRAME_PATHS[frameKey];
      const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 25"><path d="${framePath}" fill="${themeColor}"/></svg>`;
      const faviconHref = `data:image/svg+xml,${encodeURIComponent(faviconSvg)}`;

      iconLink.href = faviconHref;
      shortcutLink.href = faviconHref;

      frameIndex = (frameIndex + 1) % MIXED_FAVICON_FRAMES.length;
    };

    renderFrame();
    if (window.matchMedia?.(NO_FAVICON_MEDIA_QUERY).matches) {
      return () => headObserver.disconnect();
    }

    const intervalId = window.setInterval(
      renderFrame,
      FAVICON_FRAME_DURATION_MS,
    );

    return () => {
      window.clearInterval(intervalId);
      headObserver.disconnect();
    };
  }, [themeColor]);

  return null;
}
