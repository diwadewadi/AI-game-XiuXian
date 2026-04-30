export type AiSettings = {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
};

const settingsKey = "xiuxian.aiSettings.v1";

export const defaultAiSettings: AiSettings = {
  enabled: false,
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  model: "",
};

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

export function loadAiSettings(): AiSettings {
  const raw = localStorage.getItem(settingsKey);
  if (!raw) return defaultAiSettings;

  try {
    return { ...defaultAiSettings, ...JSON.parse(raw) } as AiSettings;
  } catch {
    localStorage.removeItem(settingsKey);
    return defaultAiSettings;
  }
}

export function saveAiSettings(settings: AiSettings): void {
  localStorage.setItem(
    settingsKey,
    JSON.stringify({
      ...settings,
      baseUrl: normalizeBaseUrl(settings.baseUrl),
      apiKey: settings.apiKey.trim(),
      model: settings.model.trim(),
    }),
  );
}

export function isAiConfigured(settings: AiSettings): boolean {
  return Boolean(
    settings.enabled &&
      normalizeBaseUrl(settings.baseUrl) &&
      settings.apiKey.trim() &&
      settings.model.trim(),
  );
}

export async function fetchOpenAiModels(settings: Pick<AiSettings, "baseUrl" | "apiKey">): Promise<string[]> {
  const baseUrl = normalizeBaseUrl(settings.baseUrl);
  const response = await fetch(`${baseUrl}/models`, {
    headers: {
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(detail || `获取模型失败：${response.status}`);
  }

  const payload = (await response.json()) as { data?: Array<{ id?: string }> };
  return (payload.data ?? [])
    .map((model) => model.id)
    .filter((id): id is string => Boolean(id))
    .sort((a, b) => a.localeCompare(b));
}
