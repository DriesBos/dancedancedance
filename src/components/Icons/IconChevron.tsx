interface Props {
  className?: string;
}

// Tail-less arrowhead. Rendered at 12 x 8px, so one unit is one pixel and
// the 2 unit stroke draws 2px. Points down; rotate it
// for other directions.
const IconChevron = ({ className }: Props) => {
  return (
    <svg viewBox="0 0 12 8" className={className ? className : ''}>
      <path
        d="M1 1.5 L6 6.5 L11 1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
};

export default IconChevron;
