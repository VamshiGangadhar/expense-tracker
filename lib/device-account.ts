export function deviceAccountId(token: string | null) {
  const payload = token?.split(".")[1];
  if (!payload) return null;
  try {
    const { _id } = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof _id === "string" && /^[a-f\d]{24}$/i.test(_id) ? _id.toLowerCase() : null;
  } catch {
    return null;
  }
}
