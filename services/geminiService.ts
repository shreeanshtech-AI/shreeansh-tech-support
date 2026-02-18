
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { SYSTEM_INSTRUCTION } from "../constants.tsx";

class GeminiService {
  private getModelName(attempt: number): string {
    // Try Pro for complex strategy, fallback to Flash for maximum availability
    return attempt === 0 ? 'gemini-3-pro-preview' : 'gemini-3-flash-preview';
  }

  async sendMessage(history: any[], message: string, attempt: number = 0): Promise<string> {
    try {
      const apiKey = process.env.API_KEY || '';
      if (!apiKey) {
        return "System Error: API Key is not configured. Please set API_KEY in your environment variables.";
      }

      const ai = new GoogleGenAI({ apiKey });
      const modelName = this.getModelName(attempt);
      
      const response: GenerateContentResponse = await ai.models.generateContent({
        model: modelName,
        contents: [
          ...history,
          { role: 'user', parts: [{ text: message }] }
        ],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.7,
          // Only use thinkingBudget for Pro model
          ...(modelName === 'gemini-3-pro-preview' ? { thinkingConfig: { thinkingBudget: 32768 } } : {})
        },
      });

      const text = response.text;
      return text || "I apologize, I processed your request but the response was empty. How else can I assist you?";
    } catch (error: any) {
      console.error(`Gemini API Error (Model: ${this.getModelName(attempt)}):`, error);
      
      // If Pro fails and we haven't tried Flash yet, fallback
      if (attempt === 0) {
        return this.sendMessage(history, message, 1);
      }
      
      return "I encountered a technical interruption. Please try rephrasing your inquiry or contact our support team directly.";
    }
  }

  async getInitialGreeting(): Promise<string> {
    return "Hello 👋 Welcome to ShreeanshTech. I’m your Pro AI Solutions Consultant. May I know your name?";
  }
}

export const geminiService = new GeminiService();
