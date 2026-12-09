import styles from './IconLinkOutside.module.sass';

const IconLinkOutside = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 25 25"
      className={styles.iconLinkOutside}
    >
      <path fill="currentColor" d="M12 1v2H3v19h19v-9h2v11H1V1h11Z" />
      <path
        className={styles.arrow}
        fill="currentColor"
        d="M24 8h-2V4.414L9.374 17.04 7.96 15.626 20.585 3H17V1h7v7Z"
      />
    </svg>
  );
};

export default IconLinkOutside;
