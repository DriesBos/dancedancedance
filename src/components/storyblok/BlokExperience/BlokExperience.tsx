import styles from './BlokExperience.module.sass';
import { SbBlokData, storyblokEditable } from '@storyblok/react/rsc';
import BlokSidePanels from '../../BlokSidePanels/BlokSidePanels';
import GrainyGradient from '@/components/GrainyGradient/GrainyGradient';
import ColorBurstText from '@/components/ColorBurstTypography/ColorBurstText';

const experienceItems = [
  {
    period: '2025—Present',
    name: 'Dries Bos Studio',
    role: 'Freelance Creative Developer',
  },
  {
    period: '2022—2025',
    name: 'Mmerch',
    role: 'Founding Developer',
  },
  {
    period: '2020—2022',
    name: 'Anatha',
    role: 'Lead UX Engineer',
  },
  {
    period: '2017—2019',
    name: 'Fotomat',
    role: 'Founding Developer',
  },
  {
    period: '2011—2015',
    name: 'Close My Eyes',
    role: 'E-Commerce, Founder',
  },
];

interface BlokProps {
  blok: SbBlokData;
  stackIndex?: number;
}

const BlokExperience = ({ blok, stackIndex }: BlokProps) => {
  return (
    <div
      className={`blok blok-Exp blok-Animate ${styles.blokExp}`}
      data-stack-item={stackIndex !== undefined ? true : undefined}
      style={{ zIndex: stackIndex }}
      {...storyblokEditable(blok)}
    >
      <GrainyGradient variant="blok" />
      <BlokSidePanels />
      <div className={styles.blokName}>
        <h2>
          <ColorBurstText>Experience</ColorBurstText>
        </h2>
      </div>
      <div className={styles.content}>
        {experienceItems.map(({ period, name, role }) => (
          <div className={styles.row} key={name}>
            <div className={styles.rowItem}>
              <span className={styles.rowPeriod}>
                <ColorBurstText>{period}</ColorBurstText>
              </span>
            </div>
            <div className={styles.rowItem}>
              <span className={styles.rowName}>
                <ColorBurstText>{name}</ColorBurstText>
              </span>
              <span className={styles.rowRole}>
                <ColorBurstText>{role}</ColorBurstText>
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default BlokExperience;
