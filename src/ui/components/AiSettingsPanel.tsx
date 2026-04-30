import { Check, RefreshCw, Settings, X } from "lucide-react";
import { useState } from "react";
import {
  type AiSettings,
  defaultAiSettings,
  fetchOpenAiModels,
  loadAiSettings,
  saveAiSettings,
} from "../../game/ai/aiSettings";

export function AiSettingsPanel() {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<AiSettings>(() => loadAiSettings());
  const [models, setModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [message, setMessage] = useState("");

  const updateSettings = <K extends keyof AiSettings>(key: K, value: AiSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const loadModels = async () => {
    setIsLoadingModels(true);
    setMessage("");
    try {
      const nextModels = await fetchOpenAiModels(settings);
      setModels(nextModels);
      if (nextModels.length > 0 && !nextModels.includes(settings.model)) {
        updateSettings("model", nextModels[0]);
      }
      setMessage(nextModels.length > 0 ? "模型列表已更新。" : "没有从接口读到模型。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "获取模型失败。");
    } finally {
      setIsLoadingModels(false);
    }
  };

  const saveSettings = () => {
    saveAiSettings(settings);
    setMessage(settings.enabled ? "AI 设置已保存。" : "AI 已关闭，抽奖会使用本地模拟。");
  };

  const resetSettings = () => {
    setSettings(defaultAiSettings);
    setModels([]);
    saveAiSettings(defaultAiSettings);
    setMessage("已恢复默认设置。");
  };

  return (
    <>
      <button className="ghost-button" type="button" onClick={() => setOpen(true)}>
        <Settings size={17} />
        设置
      </button>

      {open ? (
        <div className="modal-backdrop" role="presentation">
          <section className="settings-dialog" role="dialog" aria-modal="true" aria-label="AI 设置">
            <div className="settings-header">
              <div>
                <h2>AI 设置</h2>
                <p>OpenAI 兼容接口用于抽奖时生成新机缘。</p>
              </div>
              <button className="icon-button" type="button" title="关闭" onClick={() => setOpen(false)}>
                <X size={17} />
              </button>
            </div>

            <label className="setting-toggle">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(event) => updateSettings("enabled", event.target.checked)}
              />
              <span>启用真实 AI 生成</span>
            </label>

            <div className="setting-field">
              <label htmlFor="ai-base-url">接口地址</label>
              <input
                id="ai-base-url"
                type="url"
                value={settings.baseUrl}
                placeholder="https://api.openai.com/v1"
                onChange={(event) => updateSettings("baseUrl", event.target.value)}
              />
            </div>

            <div className="setting-field">
              <label htmlFor="ai-api-key">API Key</label>
              <input
                id="ai-api-key"
                type="password"
                value={settings.apiKey}
                placeholder="sk-..."
                onChange={(event) => updateSettings("apiKey", event.target.value)}
              />
            </div>

            <div className="setting-field">
              <label htmlFor="ai-model">模型</label>
              <div className="model-row">
                {models.length > 0 ? (
                  <select
                    id="ai-model"
                    value={settings.model}
                    onChange={(event) => updateSettings("model", event.target.value)}
                  >
                    {models.map((model) => (
                      <option value={model} key={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="ai-model"
                    type="text"
                    value={settings.model}
                    placeholder="先获取模型，或手动输入模型名"
                    onChange={(event) => updateSettings("model", event.target.value)}
                  />
                )}
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => void loadModels()}
                  disabled={isLoadingModels || !settings.baseUrl || !settings.apiKey}
                >
                  <RefreshCw size={16} />
                  获取模型
                </button>
              </div>
            </div>

            {message ? <p className="settings-message">{message}</p> : null}

            <div className="settings-actions">
              <button className="ghost-button" type="button" onClick={resetSettings}>
                重置
              </button>
              <button className="primary-button" type="button" onClick={saveSettings}>
                <Check size={16} />
                保存
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
