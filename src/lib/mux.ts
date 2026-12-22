/**
 * Static MP4s on Mux. `highest.mp4` is the full-size file. Videos listed here
 * also have a `720p.mp4`, a much smaller file for thumbnails and phones.
 *
 * Mux can't hold both sizes on one asset, so the small file is a second asset
 * with its own playback id. Maps full-size playback id → small playback id;
 * add an entry once the small asset's 720p version is ready.
 */
const SMALL_VERSIONS = new Map<string, string>([
  // Auguries: 5.0 MB at full size, 2.9 MB at 720p.
  [
    'YhvGB4kWvjbjpyTwCO9u1LAnUlCc01LexPAnRfnaYQ2U',
    'SNhPOe51vFJaLuomJOS5mFOH8hTIbscKl7hzoqzEQyk',
  ],
]);

export const muxMp4Url = (playbackId: string) =>
  `https://stream.mux.com/${playbackId}/highest.mp4`;

/** The 720p file where there is one, else the full-size file. */
export const muxSmallMp4Url = (playbackId: string) => {
  const smallId = SMALL_VERSIONS.get(playbackId);
  return smallId
    ? `https://stream.mux.com/${smallId}/720p.mp4`
    : muxMp4Url(playbackId);
};
