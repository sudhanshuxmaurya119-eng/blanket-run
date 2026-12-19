let accessToken = "";
export function setAccessToken(value) {
  accessToken = value || "";
}
export async function request(path, body) {
  const key = document.getElementById("access-key")?.value,
    token = accessToken || key;
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(path, {
      ...(body
        ? { method: "POST", headers, body: JSON.stringify(body) }
        : { headers }),
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok)
      throw Object.assign(new Error(data.error || "Request failed."), {
        status: response.status,
        requestId: data.requestId,
      });
    return data;
  } catch (error) {
    if (error.name === "AbortError")
      throw new Error(
        "The request timed out. Refresh before retrying a change.",
      );
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
