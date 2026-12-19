import api from "@/dataset_services/api";

export async function openDatabaseReportsSession() {
  const { data } = await api.post<{ achilles: string; dqd: string }>(
    "/database-reports/session/",
  );

  return data;
}
