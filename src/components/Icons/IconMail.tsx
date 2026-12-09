import styles from './IconMail.module.sass';

const IconMail = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 25 25"
      className={styles.iconMail}
    >
      {/* Closed envelope */}
      <path
        className={styles.closed}
        fill="currentColor"
        d="M25 3.5H.013L0 23.5h25zm-2 18H2V8l10.5 6.25L23 8zm-10.5-9.75L2 5.5h21z"
      />
      {/* Open envelope, shown on hover: same box, flap flipped up on the top edge */}
      <path
        className={styles.open}
        fill="currentColor"
        fillRule="evenodd"
        d="M25 3.5H0v20h25zm-2 18H2v-16h21zM0 3.5h25L12.5-4.5zm3.71 0h17.58L12.5-2.126z"
      />
    </svg>
  );
};

export default IconMail;
