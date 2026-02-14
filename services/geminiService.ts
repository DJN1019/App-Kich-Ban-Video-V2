import { GoogleGenAI } from "@google/genai";

// Helper to get the effective API key
export const getEffectiveApiKey = (userKey?: string): string => {
  if (userKey && userKey.trim().length > 0) {
    return userKey;
  }
  // Fallback to environment variable if available
  return process.env.API_KEY || '';
};

export const generateScript = async (apiKey: string, prompt: string): Promise<string> => {
  if (!apiKey) throw new Error("API Key is required");
  
  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text || "";
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};

// Internal Helper: Translate and Optimize Prompt from Vietnamese to English
// This prevents encoding issues and improves image quality significantly
const optimizePromptForImage = async (apiKey: string, originalPrompt: string): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey });
    // Use a fast text model to translate/optimize
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `You are a professional AI Prompt Engineer. 
      Task: Convert the following description (which is likely in Vietnamese or English) into a detailed, high-quality ENGLISH prompt for an image generation model.
      
      Input Text: "${originalPrompt}"
      
      CRITICAL GUIDELINES:
      1. Translate the semantic meaning accurately to English.
      2. IF the input explicitly says "NO CHARACTERS" or "NO HUMANS", you MUST ENFORCE this in the output prompt (e.g., "empty scenery, no humans, landscape only"). Do NOT add random people.
      3. IF the input explicitly lists specific characters (e.g., "Character A: description"), you MUST INCLUDE them in the prompt with their descriptions.
      4. Enhance the prompt with visual keywords (lighting, texture, atmosphere, artistic style) based on the context.
      5. Output ONLY the final English prompt string. Do not include explanations.`,
    });
    return response.text?.trim() || originalPrompt;
  } catch (error) {
    console.warn("Prompt optimization failed, falling back to original:", error);
    return originalPrompt;
  }
};

// New: Suggest Script from Idea
export const suggestScriptFromIdea = async (apiKey: string, idea: string): Promise<Array<{script: string, visual: string}>> => {
  if (!apiKey) throw new Error("API Key is required");

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `
      You are a professional Video Scriptwriter.
      Task: Create a detailed video script based on the following user idea: "${idea}"
      
      Requirements:
      1. Break the video down into 5-10 scenes (rows).
      2. For each scene, provide:
         - "script": The voiceover text or text overlay (in Vietnamese).
         - "visual": A detailed visual description for an AI image generator (describing the environment, action, lighting, angle) (in English or Vietnamese).
      
      Output Format:
      Strictly return a JSON Array of objects. Do not include markdown formatting like \`\`\`json.
      Example:
      [
        {"script": "Xin chào mọi người", "visual": "A close up shot of a friendly person waving, sunny park background"},
        ...
      ]
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text || "[]";
    // Cleanup in case model wraps in markdown despite instructions
    const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(jsonStr);

  } catch (error) {
    console.error("Script Suggestion Error:", error);
    throw error;
  }
};

// Generate Image using Gemini 2.5 Flash Image
// Supports reference images (from character + scene specific) + text prompt
export const generateSceneImage = async (
  apiKey: string, 
  prompt: string, 
  characterImages: string[], // Array of base64 strings
  sceneReferenceImages: string[], // Array of specific scene references
  aspectRatio: string = "16:9", // Aspect ratio configuration
  styleReferenceImage?: string // New: Optional style reference from previous scenes
): Promise<string> => {
  if (!apiKey) throw new Error("API Key is required");

  try {
    // STEP 1: Optimize the prompt (Translate VN -> EN)
    const optimizedPrompt = await optimizePromptForImage(apiKey, prompt);
    
    const ai = new GoogleGenAI({ apiKey });
    const parts: any[] = [];

    // 0. Add Style Reference Image (Highest Priority for consistency)
    if (styleReferenceImage) {
        const cleanStyleRef = styleReferenceImage.split(',')[1] || styleReferenceImage;
        parts.push({
            inlineData: {
                mimeType: 'image/png',
                data: cleanStyleRef
            }
        });
    }

    // 1. Add Scene Reference Images
    sceneReferenceImages.forEach(refImg => {
        const cleanRef = refImg.split(',')[1] || refImg;
        parts.push({
            inlineData: {
                mimeType: 'image/png',
                data: cleanRef
            }
        });
    });

    // 2. Add character reference images
    characterImages.forEach(base64 => {
      // Clean base64 string if it contains data prefix
      const cleanBase64 = base64.split(',')[1] || base64;
      parts.push({
        inlineData: {
          mimeType: 'image/png', // Assuming PNG/JPEG, API is flexible
          data: cleanBase64
        }
      });
    });

    // 3. Add the text prompt (Optimized English version)
    parts.push({ text: optimizedPrompt });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: { parts },
      config: {
        imageConfig: {
           aspectRatio: aspectRatio as any
        }
      }
    });

    // Extract image from response
    // Iterate through parts to find the image
    const content = response.candidates?.[0]?.content;
    if (content?.parts) {
      for (const part of content.parts) {
        if (part.inlineData && part.inlineData.data) {
          return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
        }
      }
    }
    
    throw new Error("No image data found in response");

  } catch (error) {
    console.error("Gemini Image Generation Error:", error);
    throw error;
  }
};

// Generate a standalone image from a prompt (for Gallery)
export const generateImageFromPrompt = async (
  apiKey: string,
  prompt: string,
  aspectRatio: string = "16:9"
): Promise<string> => {
  // Reuse the logic but with empty reference arrays
  return generateSceneImage(apiKey, prompt, [], [], aspectRatio);
};

// Edit/Refine an existing generated image
export const refineGeneratedImage = async (
  apiKey: string,
  originalImageBase64: string,
  prompt: string
): Promise<string> => {
  if (!apiKey) throw new Error("API Key is required");

  try {
    // STEP 1: Optimize the refinement prompt
    const optimizedPrompt = await optimizePromptForImage(apiKey, prompt);

    const ai = new GoogleGenAI({ apiKey });
    const cleanBase64 = originalImageBase64.split(',')[1] || originalImageBase64;

    const parts = [
      {
        inlineData: {
          mimeType: 'image/png',
          data: cleanBase64
        }
      },
      { text: optimizedPrompt }
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: { parts }
    });

    const content = response.candidates?.[0]?.content;
    if (content?.parts) {
      for (const part of content.parts) {
        if (part.inlineData && part.inlineData.data) {
          return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
        }
      }
    }
    throw new Error("No image data found in response");
  } catch (error) {
    console.error("Gemini Image Refinement Error:", error);
    throw error;
  }
};


// Mock image generation for testing without API key or keys lacking permission
export const generateMockImage = async (): Promise<string> => {
  return `https://picsum.photos/1024/1024?random=${Math.random()}`;
};