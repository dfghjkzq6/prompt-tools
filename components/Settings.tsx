
import React from 'react';
import { AppSettings, ToolType, AIProvider } from '../types';
import { AI_MODELS, TOOLS } from '../constants';
import { storageService } from '../services/storageService';
import { aiService } from '../services/aiService';
import { ApiKeyService } from '../src/services/apiKeyService';
import { AlertCircle, CheckCircle2, Loader2, Save, Cpu, Key, ExternalLink, Globe, ShieldCheck, ShieldAlert, Server, Info, Eye, EyeOff } from 'lucide-react';

type ValidationStatus = 'idle' | 'checking' | 'valid' | 'invalid' | 'missing';

const Settings: React.FC = () => {
  const [settings, setSettings] = React.useState<AppSettings>(storageService.getSettings());
  const [isTesting, setIsTesting] = React.useState(false);
  const [testResult, setTestResult] = React.useState<'success' | 'error' | null>(null);
  const [showApiKeys, setShowApiKeys] = React.useState<Record<string, boolean>>({});
  
  const [valStatuses, setValStatuses] = React.useState<Record<string, ValidationStatus>>({
    openai: 'idle',
    groq: 'idle',
    openrouter: 'idle',
    gemini: 'idle'
  });

  React.useEffect(() => {
    const providers: AIProvider[] = ['gemini', 'openai', 'groq', 'openrouter'];
    const timers = providers.map(p => {
      const key = ApiKeyService.getApiKey(p);
      if (!key || key.trim() === '') {
        setValStatuses(prev => ({ ...prev, [p]: 'missing' }));
        return null;
      }
      setValStatuses(prev => ({ ...prev, [p]: 'checking' }));
      return setTimeout(async () => {
        const isValid = await aiService.testConnection(p, '', key);
        setValStatuses(prev => ({ ...prev, [p]: isValid ? 'valid' : 'invalid' }));
      }, 1000);
    });
    return () => timers.forEach(t => t && clearTimeout(t));
  }, []);

  const handleOpenGeminiKey = async () => {
    const aistudio = (window as any).aistudio;
    if (aistudio?.openSelectKey) {
      await aistudio.openSelectKey();
      setSettings(prev => ({ ...prev, hasKeySelected: true }));
    }
  };

  const updateKey = (provider: string, val: string) => {
    ApiKeyService.setApiKey(provider, val);
    setSettings(prev => ({
      ...prev,
      apiKeys: { ...prev.apiKeys, [provider]: val }
    }));
    
    // Trigger validation for this key
    if (val.trim()) {
      setValStatuses(prev => ({ ...prev, [provider]: 'checking' }));
      setTimeout(async () => {
        const isValid = await aiService.testConnection(provider as AIProvider, '', val);
        setValStatuses(prev => ({ ...prev, [provider]: isValid ? 'valid' : 'invalid' }));
      }, 1000);
    } else {
      setValStatuses(prev => ({ ...prev, [provider]: 'missing' }));
    }
  };

  const toggleKeyVisibility = (provider: string) => {
    setShowApiKeys(prev => ({ ...prev, [provider]: !prev[provider] }));
  };

  const maskKey = (key: string) => {
    if (!key) return 'Not set';
    if (key.length <= 8) return key;
    return key.substring(0, 8) + '...' + key.substring(key.length - 4);
  };

  const handleSave = () => {
    storageService.saveSettings({ ...settings, isConfigured: true });
    alert('Configuration saved successfully!');
  };

  const testConnection = async () => {
    setIsTesting(true); setTestResult(null);
    try {
      const ok = await aiService.testConnection(settings.provider, settings.model);
      setTestResult(ok ? 'success' : 'error');
    } catch { setTestResult('error'); }
    finally { setIsTesting(false); }
  };

  const handleModelChange = (modelId: string) => {
    const model = AI_MODELS.find(m => m.id === modelId);
    if (model) {
      setSettings(prev => ({ ...prev, model: modelId, provider: model.provider }));
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in duration-500 pb-12">
      <div>
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white uppercase tracking-tight">Configuration</h1>
        <p className="text-slate-500 dark:text-slate-400 font-bold text-[10px] uppercase tracking-[0.2em]">System Protocols</p>
      </div>

      <div className="space-y-6">
        {/* Security & Proxy Section */}
        <section className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 bg-slate-50/50 dark:bg-slate-900/50">
            <Server className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            <h2 className="text-[10px] font-bold text-slate-950 dark:text-white uppercase tracking-widest">Inference Proxy (Production Mode)</h2>
          </div>
          <div className="p-6 space-y-4">
            <div className="p-3 bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/50 flex gap-3">
              <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <p className="text-[9px] font-medium text-indigo-700 dark:text-indigo-400 uppercase leading-relaxed">
                Using a Cloudflare Worker proxy is required for localhost. It secures your API keys and prevents 400 'Invalid Key' errors.
              </p>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-900 dark:text-white uppercase">Proxy Routing</p>
                <p className={`text-[8px] uppercase tracking-tight font-bold ${settings.useProxy ? 'text-green-600' : 'text-slate-400'}`}>
                  {settings.useProxy ? 'Active - Routing through Worker' : 'Inactive - Direct Browser Request'}
                </p>
              </div>
              <button 
                onClick={() => setSettings({...settings, useProxy: !settings.useProxy})}
                className={`w-10 h-5 rounded-full relative transition-colors ${settings.useProxy ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-800'}`}
              >
                <div className={`absolute top-1 w-3 h-3 rounded-full transition-all ${settings.useProxy ? 'right-1 bg-white' : 'left-1 bg-white dark:bg-slate-400'}`} />
              </button>
            </div>
            
            <div className="space-y-2">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Worker Endpoint URL</label>
              <input 
                type="text"
                placeholder="https://your-worker.workers.dev"
                className="w-full px-4 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[10px] dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                value={settings.proxyUrl || ''}
                onChange={(e) => setSettings({...settings, proxyUrl: e.target.value})}
              />
              <p className="text-[7px] text-slate-400 uppercase italic">Must be a POST endpoint returning valid JSON.</p>
            </div>
          </div>
        </section>

        {/* Engine Selection */}
        <section className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 bg-slate-50/50 dark:bg-slate-900/50">
            <Cpu className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            <h2 className="text-[10px] font-bold text-slate-950 dark:text-white uppercase tracking-widest">Inference Engine</h2>
          </div>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Model Selection</label>
                <select 
                  className="w-full px-4 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-bold text-[11px] dark:text-white focus:outline-none"
                  value={settings.model}
                  onChange={(e) => handleModelChange(e.target.value)}
                >
                  {AI_MODELS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
              <div className="flex items-end">
                <button 
                  onClick={testConnection}
                  disabled={isTesting}
                  className="w-full py-2 bg-slate-950 dark:bg-white text-white dark:text-slate-950 font-bold uppercase tracking-widest text-[9px] active:scale-95 disabled:opacity-50 transition-all h-[38px]"
                >
                  {isTesting ? <Loader2 className="w-3 h-3 animate-spin mx-auto" /> : 'Ping Neural Node'}
                </button>
              </div>
            </div>

            {testResult && (
              <div className={`p-4 flex items-center gap-3 border animate-in slide-in-from-top-2 ${testResult === 'success' ? 'bg-green-50 text-green-700 border-green-100 dark:bg-green-950/20 dark:text-green-400 dark:border-green-900/50' : 'bg-red-50 text-red-700 border-red-100 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/50'}`}>
                {testResult === 'success' ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <AlertCircle className="w-4 h-4 text-red-500" />}
                <p className="text-[9px] font-bold uppercase tracking-tight">
                  {testResult === 'success' ? 'Endpoint Handshake Verified' : 'Handshake Failed. Check Worker secret keys.'}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* API Keys Management */}
        <section className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 bg-slate-50/50 dark:bg-slate-900/50">
            <Key className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            <h2 className="text-[10px] font-bold text-slate-950 dark:text-white uppercase tracking-widest">API Keys Management</h2>
          </div>
          <div className="p-6 space-y-4">
            {['gemini', 'openai', 'groq', 'openrouter'].map((provider) => (
              <div key={provider} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300">
                    {provider.toUpperCase()}
                    {provider === 'gemini' && ' (Default)'}
                  </span>
                  <div className="flex items-center gap-2">
                    {valStatuses[provider] === 'valid' && <ShieldCheck className="w-3 h-3 text-green-500" />}
                    {valStatuses[provider] === 'invalid' && <ShieldAlert className="w-3 h-3 text-red-500" />}
                    {valStatuses[provider] === 'checking' && <Loader2 className="w-3 h-3 animate-spin text-blue-500" />}
                    {valStatuses[provider] === 'missing' && <span className="text-[7px] text-red-500 uppercase">Not Set</span>}
                  </div>
                </div>
                <div className="flex gap-2">
                  <input 
                    type={showApiKeys[provider] ? "text" : "password"}
                    placeholder={`Enter ${provider.toUpperCase()} API key...`}
                    className="flex-1 px-4 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 font-mono text-[9px] dark:text-white focus:outline-none focus:border-blue-500"
                    value={ApiKeyService.getApiKey(provider) || ''}
                    onChange={(e) => updateKey(provider, e.target.value)}
                  />
                  <button
                    onClick={() => toggleKeyVisibility(provider)}
                    className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    {showApiKeys[provider] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {ApiKeyService.getApiKey(provider) && (
                  <p className="text-[7px] text-slate-500 dark:text-slate-400">
                    Current: {showApiKeys[provider] ? ApiKeyService.getApiKey(provider) : maskKey(ApiKeyService.getApiKey(provider))}
                  </p>
                )}
              </div>
            ))}
            
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex gap-3">
                <button
                  onClick={() => window.location.href = '#/apikeys'}
                  className="flex-1 px-4 py-2 bg-blue-500 text-white text-[9px] font-bold uppercase tracking-wider rounded hover:bg-blue-600 transition-colors"
                >
                  Advanced Key Management
                </button>
                <button
                  onClick={() => {
                    if (confirm('Clear all API keys? This cannot be undone.')) {
                      ApiKeyService.clearAllKeys();
                      setSettings(storageService.getSettings());
                    }
                  }}
                  className="px-4 py-2 bg-red-500 text-white text-[9px] font-bold uppercase tracking-wider rounded hover:bg-red-600 transition-colors"
                >
                  Clear All
                </button>
              </div>
            </div>
          </div>
        </section>

        <button 
          onClick={handleSave}
          className="w-full bg-slate-950 dark:bg-white text-white dark:text-slate-950 py-4 rounded-none font-bold uppercase tracking-[0.3em] hover:bg-slate-800 dark:hover:bg-slate-100 transition-all text-[11px] active:scale-95 shadow-lg"
        >
          Commit Configuration
        </button>
      </div>
    </div>
  );
};

export default Settings;
