import api from "@/dataset_services/api";

export async function openDatabaseReportsSession() {
  const { data } = await api.post<{ ares?: string; dqd?: string; achilles?: string }>(
    "/database-reports/session/",
  );

  return data;
}
