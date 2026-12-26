import "server-only";
/** Today in India (YYYY-MM-DD), for sticker start and end dates. */
export const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
