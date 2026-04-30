const KEY = "textile_studio_auth";

export const isAuthed = () => typeof window !== "undefined" && sessionStorage.getItem(KEY) === "1";
export const setAuthed = () => sessionStorage.setItem(KEY, "1");
export const clearAuth = () => sessionStorage.removeItem(KEY);
