import { AppSettings } from '../../types'

export class ApiKeyService {
  private static readonly STORAGE_KEY = 'pv_api_keys'
  
  // Default API keys
  private static defaultKeys = {
    gemini: 'AIzaSyAgLhu_ZnGIkdQ701taKH7HRMUOhfJhA74',
    openai: '',
    groq: '',
    openrouter: ''
  }

  // Get all API keys
  static getApiKeys(): Record<string, string> {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY)
      if (stored) {
        return JSON.parse(stored)
      }
    } catch (error) {
      console.error('Error loading API keys:', error)
    }
    
    // Return default keys if nothing stored
    return { ...this.defaultKeys }
  }

  // Set API key for a specific provider
  static setApiKey(provider: string, key: string): void {
    try {
      const keys = this.getApiKeys()
      keys[provider] = key
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(keys))
      console.log(`✅ API key updated for ${provider}`)
    } catch (error) {
      console.error('Error saving API key:', error)
    }
  }

  // Get API key for a specific provider
  static getApiKey(provider: string): string {
    const keys = this.getApiKeys()
    return keys[provider] || ''
  }

  // Remove API key for a provider
  static removeApiKey(provider: string): void {
    try {
      const keys = this.getApiKeys()
      delete keys[provider]
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(keys))
      console.log(`🗑️ API key removed for ${provider}`)
    } catch (error) {
      console.error('Error removing API key:', error)
    }
  }

  // Check if provider has a valid API key
  static hasValidKey(provider: string): boolean {
    const key = this.getApiKey(provider)
    return key.length > 10 // Basic validation
  }

  // Get all providers with valid keys
  static getProvidersWithKeys(): string[] {
    const keys = this.getApiKeys()
    return Object.keys(keys).filter(provider => this.hasValidKey(provider))
  }

  // Initialize with default keys if none exist
  static initializeDefaults(): void {
    const existingKeys = this.getApiKeys()
    const hasAnyKeys = Object.values(existingKeys).some(key => key.length > 0)
    
    if (!hasAnyKeys) {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.defaultKeys))
      console.log('🔑 Initialized default API keys')
    }
  }

  // Export keys as JSON (for backup)
  static exportKeys(): string {
    return JSON.stringify(this.getApiKeys(), null, 2)
  }

  // Import keys from JSON
  static importKeys(jsonString: string): boolean {
    try {
      const keys = JSON.parse(jsonString)
      if (typeof keys === 'object' && keys !== null) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(keys))
        console.log('📥 API keys imported successfully')
        return true
      }
    } catch (error) {
      console.error('Error importing API keys:', error)
    }
    return false
  }

  // Clear all API keys
  static clearAllKeys(): void {
    try {
      localStorage.removeItem(this.STORAGE_KEY)
      console.log('🧹 All API keys cleared')
    } catch (error) {
      console.error('Error clearing API keys:', error)
    }
  }
}

// Initialize defaults on import
ApiKeyService.initializeDefaults()
