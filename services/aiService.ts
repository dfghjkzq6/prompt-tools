
import { GoogleGenAI, Type } from "@google/genai";
import { storageService } from "./storageService";
import { ApiKeyService } from "../src/services/apiKeyService";
import { ToolType, AIProvider } from "../types";

export const aiService = {
  generate: async (toolType: ToolType, defaultInstruction: string, prompt: string): Promise<string[]> => {
    const settings = storageService.getSettings();
    const systemInstruction = settings.customInstructions?.[toolType] || defaultInstruction;
    const provider = settings.provider || 'gemini';

    // Priority 1: Cloudflare Worker Proxy (Solves Localhost 400 errors)
    if (provider === 'gemini' && settings.useProxy && settings.proxyUrl) {
      const combinedPrompt = `SYSTEM INSTRUCTION: ${systemInstruction}\n\nUSER INPUT: ${prompt}\n\nIMPORTANT: Respond ONLY with a valid JSON array of strings.`;
      return aiService.generateViaProxy(settings.proxyUrl, combinedPrompt);
    }

    // Priority 2: Native Gemini (Requires API_KEY in env, usually fails on local browser)
    if (provider === 'gemini') {
      return aiService.generateGemini(settings.model, systemInstruction, prompt);
    }

    // Priority 3: Other Providers (OpenAI/Groq)
    return aiService.generateOpenAICompatible(provider, settings.model, systemInstruction, prompt);
  },

  generateViaProxy: async (proxyUrl: string, combinedPrompt: string): Promise<string[]> => {
    // Ensure clean URL without query strings as per user instruction
    const cleanUrl = proxyUrl.trim().split('?')[0];
    
    try {
      const response = await fetch(cleanUrl, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify({ prompt: combinedPrompt })
      });

      if (!response.ok) {
        throw new Error(`Worker Error: ${response.status}`);
      }

      const data = await response.json();
      
      // Handle various response shapes from the worker
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 
                   data.text || 
                   data.response || 
                   data.output;
      
      if (!text) throw new Error("Worker returned no content. Check Worker API Key.");

      // Clean markdown formatting if model wrapped JSON in backticks
      const cleanedText = text.replace(/```json|```/g, '').trim();
      try {
        const parsed = JSON.parse(cleanedText);
        return Array.isArray(parsed) ? parsed : [cleanedText];
      } catch {
        return [text]; // Fallback to raw text if not JSON
      }
    } catch (err: any) {
      throw new Error(`Proxy Link Failed: ${err.message}. Ensure your Worker is active.`);
    }
  },

  generateGemini: async (model: string, system: string, prompt: string): Promise<string[]> => {
    const apiKey = ApiKeyService.getApiKey('gemini');
    if (!apiKey) throw new Error("Gemini API key not found. Please add your API key in Settings.");

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: system,
        temperature: 0.7,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      },
    });

    const text = response.text;
    if (!text) return [];
    try {
      const parsed = JSON.parse(text);
      return Array.isArray(parsed) ? parsed : [text];
    } catch {
      return [text];
    }
  },

  generateOpenAICompatible: async (provider: AIProvider, model: string, system: string, prompt: string): Promise<string[]> => {
    const settings = storageService.getSettings();
    let apiKey = '';
    let url = '';

    switch (provider) {
      case 'openai': apiKey = ApiKeyService.getApiKey('openai'); url = 'https://api.openai.com/v1/chat/completions'; break;
      case 'groq': apiKey = ApiKeyService.getApiKey('groq'); url = 'https://api.groq.com/openai/v1/chat/completions'; break;
      case 'openrouter': apiKey = ApiKeyService.getApiKey('openrouter'); url = 'https://openrouter.ai/api/v1/chat/completions'; break;
    }

    if (!apiKey) throw new Error(`API key for ${provider.toUpperCase()} not found.`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system + " Respond only with a JSON array of strings." },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || `Provider Fail: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;
    try {
      const cleaned = content.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return Array.isArray(parsed) ? parsed : [content];
    } catch {
      return [content];
    }
  },

  testConnection: async (provider: AIProvider, model: string, manualKey?: string) => {
    const settings = storageService.getSettings();
    const keyToTest = manualKey || ApiKeyService.getApiKey(provider);

    try {
      if (provider === 'gemini') {
        if (settings.useProxy && settings.proxyUrl) {
          const res = await fetch(settings.proxyUrl.split('?')[0], { 
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: 'ping' }) 
          });
          return res.ok;
        }
        const apiKey = ApiKeyService.getApiKey('gemini');
        if (!apiKey) return false;
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model,
          contents: "ping",
          config: { maxOutputTokens: 5, thinkingConfig: { thinkingBudget: 0 } }
        });
        return !!response.text;
      } else {
        if (!keyToTest) return false;
        const url = provider === 'openai' ? 'https://api.openai.com/v1/models' : 
                    provider === 'groq' ? 'https://api.groq.com/openai/v1/models' :
                    'https://openrouter.ai/api/v1/auth/key';
        const response = await fetch(url, { headers: { 'Authorization': `Bearer ${keyToTest}` } });
        return response.ok;
      }
    } catch {
      return false;
    }
  }
};
