import type { ReactNode } from 'react';
import GrainyGradient from '@/components/GrainyGradient/GrainyGradient';
import BlokSidePanels from '@/components/BlokSidePanels/BlokSidePanels';
import styles from './BlokTool.module.sass';

/**
 * The page shell for a tool at /tools/<slug>: one blok between the site
 * header and footer, sized to hold an interactive tool. Follows the site's
 * fullscreen toggle like any other blok.
 */
const BlokTool = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="page page-General page-Tool">
    <section className={`blok blok-Animate ${styles.blok}`} aria-label={title}>
      <GrainyGradient variant="blok" />
      <BlokSidePanels />
      <div className={styles.body}>{children}</div>
    </section>
  </div>
);

export default BlokTool;
