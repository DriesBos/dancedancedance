import Link from 'next/link';
import ColorBurstText from '@/components/ColorBurstTypography/ColorBurstText';
import { SOCIAL_STUDIO_ENABLED } from '@/lib/social/enabled';

const FooterNav = () => {
  return (
    <>
      <Link href="/" prefetch={true} className="cursorInteract linkAnimation">
        <ColorBurstText>Work</ColorBurstText>
      </Link>
      <Link href="/tools" prefetch={true} className="cursorInteract linkAnimation">
        <ColorBurstText>Tools</ColorBurstText>
      </Link>
      <Link href="/about" prefetch={true} className="cursorInteract linkAnimation">
        <ColorBurstText>About</ColorBurstText>
      </Link>
      {/* Local dev and previews only: the flag is false in production builds. */}
      {SOCIAL_STUDIO_ENABLED && (
        <Link href="/dev/social" prefetch={false} className="cursorInteract linkAnimation">
          <ColorBurstText>Social</ColorBurstText>
        </Link>
      )}
    </>
  );
};

export default FooterNav;
