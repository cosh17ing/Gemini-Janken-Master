import { GoogleGenAI, Modality, Schema } from "@google/genai";
import { JankenMove, AnalysisResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Image Analysis ---
export const analyzeHandImage = async (base64Image: string, mimeType: string): Promise<AnalysisResult> => {
  try {
    const prompt = `
      Analyze this image. Determine if it shows a hand gesture for Rock, Paper, or Scissors.
      
      Return a JSON object with:
      1. "move": one of "ROCK", "PAPER", "SCISSORS", or "UNKNOWN" (if not clear).
      2. "description": A short, fun description of what you see (max 20 words).
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Image
            }
          },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
      }
    });

    const text = response.text || "{}";
    const json = JSON.parse(text);
    
    // Normalize response
    let move = JankenMove.UNKNOWN;
    if (json.move === "ROCK") move = JankenMove.ROCK;
    if (json.move === "PAPER") move = JankenMove.PAPER;
    if (json.move === "SCISSORS") move = JankenMove.SCISSORS;

    return {
      move,
      description: json.description || "I couldn't quite see a hand there."
    };

  } catch (error) {
    console.error("Error analyzing image:", error);
    return { move: JankenMove.UNKNOWN, description: "Error analyzing image." };
  }
};

// --- Text to Speech ---
export const generateSpeech = async (text: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Puck' }, // Energetic voice
          },
        },
      },
    });

    const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return audioData || null;

  } catch (error) {
    console.error("Error generating speech:", error);
    return null;
  }
};
