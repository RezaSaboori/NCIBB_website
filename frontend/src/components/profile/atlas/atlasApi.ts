import api from "@/dataset_services/api";

export async function openAtlasSession() {
  const { data } = await api.post<{ url: string }>("/atlas/session/");

  return data.url;
}

export async function getAtlasTestSession() {
  const response = await fetch("/api/atlas/test/session/");
  if (!response.ok) throw new Error("ATLAS is temporarily unavailable.");

  const data: { url: string | null } = await response.json();
  return data.url;
}

export async function openAtlasTestSession(passkey: string) {
  const response = await fetch("/api/atlas/test/session/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ passkey }),
  });

  if (response.status === 403) throw new Error("Incorrect passkey.");
  if (response.status === 429) throw new Error("Too many attempts. Try again in a minute.");
  if (!response.ok) throw new Error("ATLAS is temporarily unavailable.");

  const data: { url: string } = await response.json();
  return data.url;
}
