
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { SYSTEM_INSTRUCTION } from "../constants.tsx";

class GeminiService {
  async sendMessage(history: any[], message: string): Promise<string> {
    try {
      // Use the Pro model for high-reasoning text tasks as requested
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: [
          ...history,
          { role: 'user', parts: [{ text: message }] }
        ],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.7,
          // Enabling maximum thinking budget for deep consultative reasoning
          thinkingConfig: { thinkingBudget: 32768 }
        },
      });

      return response.text || "I apologize, but I'm having trouble processing that request. Please try again.";
    } catch (error: any) {
      console.error("Gemini Pro API Error:", error);
      if (error?.message?.includes("entity was not found")) {
         return "It seems there was a configuration issue with the Pro model. Please check back shortly.";
      }
      return "I encountered a technical issue while processing your request with our Pro engine. Please try again.";
    }
  }

  async getInitialGreeting(): Promise<string> {
    return "Hello 👋 Welcome to ShreeanshTech. I’m your Pro AI Solutions Consultant. May I know your name?";
  }
}

export const geminiService = new GeminiService();
