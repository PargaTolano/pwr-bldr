/** The address of a profile. The handle comes with its "@", as the API sends it. */
export const profilePath = (handle: string) => `/@${encodeURIComponent(handle.slice(1))}`;
