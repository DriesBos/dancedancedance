interface ColorBurstTextProps {
  accessibleText?: string;
  children: string;
}

// Plain text on the server. ColorBurstTypography splits it into per-character
// `.cbc` spans on demand (desktop, burst themes, when the pointer first enters
// the surface; see splitColorBurst.ts), so phones and other themes never get
// the extra markup. Contract: `[data-cb]` wraps one `[data-cb-src]` with the text.
const ColorBurstText = ({ accessibleText, children }: ColorBurstTextProps) =>
  accessibleText !== undefined ? (
    <span data-cb="">
      <span className="visuallyHidden">{accessibleText}</span>
      <span data-cb-src="" aria-hidden="true">
        {children}
      </span>
    </span>
  ) : (
    <span data-cb="">
      <span data-cb-src="">{children}</span>
    </span>
  );

export default ColorBurstText;
