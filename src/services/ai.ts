import { GoogleGenAI, Type } from "@google/genai";

export interface ProductAnalysis {
  clothingType: string;
  colors: string;
  fabric: string;
  patterns: string;
  designDetails: string;
  length: string;
  fit: string;
  description: string;
  shopifyTitle: string;
  shopifyDescription: string;
  instagramCaption: string;
}

export async function analyzeProductImage(base64Image: string, mimeType: string): Promise<ProductAnalysis> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: [
          {
            inlineData: {
              data: base64Image.split(",")[1],
              mimeType: mimeType,
            },
          },
          {
            text: `Analyze this clothing product image deeply. Provide a structured analysis including:
            - clothingType (e.g., kurti, lehenga, shirt, dress)
            - colors (primary and secondary)
            - fabric (e.g., silk, cotton, net, embroidered)
            - patterns (e.g., printed, plain, heavy work)
            - designDetails (neck style, sleeves, embroidery, texture, stitching)
            - length (crop, full, mid-length)
            - fit (tight, loose, body-fit)
            - description (a concise, highly detailed technical description for an AI image generator to replicate this EXACT garment without any changes or hallucinations).
            - shopifyTitle (a high-converting, SEO-friendly product title for Shopify)
            - shopifyDescription (a detailed, professional Shopify product description in HTML format using <p>, <ul>, and <li> tags)
            - instagramCaption (a unique, short, and engaging Instagram caption with relevant hashtags).
            
            Return the result as a JSON object.`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          clothingType: { type: Type.STRING },
          colors: { type: Type.STRING },
          fabric: { type: Type.STRING },
          patterns: { type: Type.STRING },
          designDetails: { type: Type.STRING },
          length: { type: Type.STRING },
          fit: { type: Type.STRING },
          description: { type: Type.STRING },
          shopifyTitle: { type: Type.STRING },
          shopifyDescription: { type: Type.STRING },
          instagramCaption: { type: Type.STRING },
        },
        required: ["clothingType", "colors", "fabric", "patterns", "designDetails", "length", "fit", "description", "shopifyTitle", "shopifyDescription", "instagramCaption"],
      },
    },
  });

  return JSON.parse(response.text);
}

export async function generatePhotoshoot(
  base64Image: string,
  mimeType: string,
  angle: "front" | "side" | "back" | "close-up",
  analysis: ProductAnalysis
) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  
  const basePrompt = `A high-end professional fashion photoshoot of a realistic human model wearing the EXACT SAME garment described here: ${analysis.description}. 
  Garment Details: Type: ${analysis.clothingType}, Color: ${analysis.colors}, Fabric: ${analysis.fabric}, Patterns: ${analysis.patterns}, Design: ${analysis.designDetails}, Length: ${analysis.length}, Fit: ${analysis.fit}.
  STRICT RULE: Do NOT modify the design. Do NOT add new patterns. Keep the same stitching and structure. The clothing must fit the model perfectly with realistic fabric physics.`;

  const anglePrompts = {
    front: `${basePrompt} Front full-body view, natural confident standing pose. Studio soft lighting, subtle shadows, depth of field. High resolution, sharp focus, realistic skin tones. Clean minimal studio background. 85mm lens effect.`,
    side: `${basePrompt} Side profile view, natural walking pose. Studio soft lighting, subtle shadows, depth of field. High resolution, sharp focus, realistic skin tones. Clean minimal studio background. 85mm lens effect.`,
    back: `${basePrompt} Back view, showing the fit and rear design details. Studio soft lighting, subtle shadows, depth of field. High resolution, sharp focus, realistic skin tones. Clean minimal studio background. 85mm lens effect.`,
    "close-up": `${basePrompt} Close-up zoom of the upper part and fabric texture. Focus on embroidery and material details. Studio soft lighting, subtle shadows, depth of field. High resolution, sharp focus, realistic skin tones. Clean minimal studio background. 85mm lens effect.`
  };

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: {
      parts: [
        {
          inlineData: {
            data: base64Image.split(",")[1],
            mimeType: mimeType,
          },
        },
        {
          text: anglePrompts[angle],
        },
      ],
    },
    config: {
      imageConfig: {
        aspectRatio: "3:4",
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
  }
  
  throw new Error("No image generated");
}

export async function generateInstagramPost(
  prompt: string,
  style: string,
  base64Image?: string,
  mimeType?: string
) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  
  const parts: any[] = [];
  if (base64Image && mimeType) {
    parts.push({
      inlineData: {
        data: base64Image.split(",")[1],
        mimeType: mimeType,
      },
    });
  }
  
  parts.push({
    text: `Create a high-converting Instagram post (1080x1350 portrait). 
    Style: ${style}. 
    Prompt: ${prompt}. 
    Requirements: Modern, aesthetic, viral-style design. Bold headline text based on the prompt. Trendy fonts, clean layout. Include product placement if image provided. Subtle shadows, gradients, highlights. Include a clear CTA (Shop Now / Limited Offer). Professional advertising quality, 85mm lens effect, cinematic lighting.`,
  });

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: { parts },
    config: {
      imageConfig: {
        aspectRatio: "9:16",
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
  }
  
  throw new Error("No image generated");
}

export async function generateBanner(
  prompt: string,
  width: number,
  height: number,
  analysis?: ProductAnalysis,
  base64Image?: string,
  mimeType?: string
) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  
  const parts: any[] = [];
  if (base64Image && mimeType) {
    parts.push({
      inlineData: {
        data: base64Image.split(",")[1],
        mimeType: mimeType,
      },
    });
  }
  
  const ratio = width / height;
  let aspectRatio: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" = "1:1";
  if (ratio > 1.5) aspectRatio = "16:9";
  else if (ratio > 1.1) aspectRatio = "4:3";
  else if (ratio < 0.6) aspectRatio = "9:16";
  else if (ratio < 0.9) aspectRatio = "3:4";

  const productContext = analysis ? `The product is: ${analysis.description}. ` : "";

  parts.push({
    text: `Create a premium high-end professional advertising banner. 
    Size: ${width}x${height}. 
    Prompt: ${prompt}. 
    ${productContext}
    
    STRICT LAYOUT RULE (MANDATORY): 
    - LEFT SIDE: Place the product image (model wearing the outfit, clean and visible). Add a soft shadow under the product for realism.
    - RIGHT SIDE: Place all text content.
    
    DESIGN STYLE & REQUIREMENTS:
    - Minimal, modern, luxury aesthetic.
    - Background: Soft gradient (beige, peach, or pastel tones). Clean and uncluttered.
    - Lighting: Soft glow effect near the text. Subtle sparkles or light particles for a premium feel.
    - Text Design (RIGHT SIDE ONLY):
        * Headline: BIG and BOLD (e.g., "SUMMER SALE"). Large, center-right aligned.
        * Subheading: Elegant font (e.g., "UP TO 50% OFF").
        * Colors: Gold or white text with a soft glow.
        * CTA Button: Rounded button with a shadow effect, positioned at the bottom-right. Dark or deep blue color. Text: "SHOP NOW".
    - Professional ad quality, 85mm lens effect on the product, high-converting visual hierarchy.`,
  });

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: { parts },
    config: {
      imageConfig: {
        aspectRatio,
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
  }
  
  throw new Error("No image generated");
}
