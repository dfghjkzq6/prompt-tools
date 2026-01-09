import React, { useState, useEffect } from 'react'
import { ApiKeyService } from '../services/apiKeyService'
import { AIProvider } from '../../types'

export const ApiKeyManager: React.FC = () => {
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({})
  const [newKey, setNewKey] = useState('')
  const [selectedProvider, setSelectedProvider] = useState<AIProvider>('gemini')
  const [showKey, setShowKey] = useState<Record<string, boolean>>({})

  const providers: AIProvider[] = ['gemini', 'openai', 'groq', 'openrouter']

  useEffect(() => {
    loadApiKeys()
  }, [])

  const loadApiKeys = () => {
    setApiKeys(ApiKeyService.getApiKeys())
  }

  const handleAddKey = () => {
    if (newKey.trim()) {
      ApiKeyService.setApiKey(selectedProvider, newKey.trim())
      setNewKey('')
      loadApiKeys()
    }
  }

  const handleRemoveKey = (provider: string) => {
    ApiKeyService.removeApiKey(provider)
    loadApiKeys()
  }

  const handleExportKeys = () => {
    const keysJson = ApiKeyService.exportKeys()
    const blob = new Blob([keysJson], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'api-keys-backup.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportKeys = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (e) => {
        const content = e.target?.result as string
        if (ApiKeyService.importKeys(content)) {
          loadApiKeys()
        }
      }
      reader.readAsText(file)
    }
  }

  const toggleKeyVisibility = (provider: string) => {
    setShowKey(prev => ({ ...prev, [provider]: !prev[provider] }))
  }

  const maskKey = (key: string) => {
    if (!key) return 'Not set'
    if (key.length <= 8) return key
    return key.substring(0, 8) + '...' + key.substring(key.length - 4)
  }

  return (
    <div className="max-w-2xl mx-auto p-6 bg-white dark:bg-slate-800 rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold mb-6 text-gray-900 dark:text-white">API Key Management</h2>
      
      {/* Add New Key Section */}
      <div className="mb-8 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
        <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Add New API Key</h3>
        <div className="flex gap-2">
          <select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value as AIProvider)}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-slate-700 text-gray-900 dark:text-white"
          >
            {providers.map(provider => (
              <option key={provider} value={provider}>
                {provider.toUpperCase()}
              </option>
            ))}
          </select>
          <input
            type="password"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder="Enter API key..."
            className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-slate-700 text-gray-900 dark:text-white"
          />
          <button
            onClick={handleAddKey}
            className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors"
          >
            Add Key
          </button>
        </div>
      </div>

      {/* Existing Keys Section */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Current API Keys</h3>
        <div className="space-y-3">
          {providers.map(provider => (
            <div key={provider} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-700 rounded-lg">
              <div className="flex items-center gap-3">
                <span className="font-medium text-gray-900 dark:text-white uppercase">{provider}</span>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {apiKeys[provider] ? (
                    <>
                      {showKey[provider] ? apiKeys[provider] : maskKey(apiKeys[provider])}
                      <button
                        onClick={() => toggleKeyVisibility(provider)}
                        className="ml-2 text-blue-500 hover:text-blue-600"
                      >
                        {showKey[provider] ? '🙈' : '👁️'}
                      </button>
                    </>
                  ) : (
                    <span className="text-red-500">Not set</span>
                  )}
                </span>
              </div>
              <div className="flex gap-2">
                {apiKeys[provider] && (
                  <button
                    onClick={() => handleRemoveKey(provider)}
                    className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 transition-colors text-sm"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Backup/Restore Section */}
      <div className="border-t pt-6">
        <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Backup & Restore</h3>
        <div className="flex gap-3">
          <button
            onClick={handleExportKeys}
            className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors"
          >
            📥 Export Keys
          </button>
          <label className="px-4 py-2 bg-purple-500 text-white rounded-md hover:bg-purple-600 transition-colors cursor-pointer">
            📤 Import Keys
            <input
              type="file"
              accept=".json"
              onChange={handleImportKeys}
              className="hidden"
            />
          </label>
          <button
            onClick={() => {
              if (confirm('Clear all API keys? This cannot be undone.')) {
                ApiKeyService.clearAllKeys()
                loadApiKeys()
              }
            }}
            className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors"
          >
            🧹 Clear All
          </button>
        </div>
      </div>

      {/* Status */}
      <div className="mt-6 p-3 bg-gray-100 dark:bg-slate-700 rounded-lg">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Providers with keys: <strong>{ApiKeyService.getProvidersWithKeys().join(', ') || 'None'}</strong>
        </p>
      </div>
    </div>
  )
}
