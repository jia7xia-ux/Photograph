"use client";

export async function adminApi<T = unknown>(
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET",
  body?: unknown,
): Promise<{ ok: true; data: T } | { ok: false; error: string; code?: string }> {
  try {
    const res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 401) window.location.href = "/admin/login";
      return { ok: false, error: data?.error?.message ?? `Request failed (${res.status}).`, code: data?.error?.code };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: "Could not reach the server." };
  }
}
