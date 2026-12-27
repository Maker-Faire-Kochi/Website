/** The window in front has the highest number. */
export const front = ref(5)
/** Tell a section's windows that someone is coming: they open and go back to their places. */
export const goto = (id: string) => dispatchEvent(new CustomEvent('os-goto', { detail: id }))
