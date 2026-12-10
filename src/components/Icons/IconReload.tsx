interface Props {
  className?: string;
}

/** A circle arrow, clockwise: the site's 25-unit grid and 2-unit lines. */
const IconReload = ({ className }: Props) => {
  return (
    <svg viewBox="0 0 25 25" fill="none" className={className ? className : ''}>
      <g stroke="currentColor" strokeWidth="2">
        <path d="M20.294 8A9 9 0 1 1 12.5 3.5" />
        <path d="M10 .5l3.5 3-3.5 3" strokeLinejoin="miter" />
      </g>
    </svg>
  );
};

export default IconReload;
