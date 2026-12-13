import api from "@/dataset_services/api";

export async function openAtlasSession() {
  const { data } = await api.post<{ url: string }>("/atlas/session/");

  return data.url;
}
