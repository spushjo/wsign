/** Joins the class names that are set. */
export const cx = (...names: (string | false | null | undefined | 0)[]) => names.filter(Boolean).join(' ') || undefined;
