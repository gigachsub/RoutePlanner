import { GoogleGenAI } from "@google/genai";
import type { UserLocation, GroundingChunk } from '../types';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

interface OptimalRouteResult {
  route: string[];
  googleMapsUrl: string;
  sources: GroundingChunk[];
}

export const getOptimalRoute = async (
  addresses: string[],
  location: UserLocation | null
): Promise<OptimalRouteResult> => {
  const addressList = addresses.join('\n');
  const prompt = `
    あなたは、複数の住所を巡回するための最適なルートを提案するAIアシスタントです。
    ユーザーから提供された住所リストと現在地を基に、最も効率的な移動順序を決定してください。

    # 指示
    - 出発点はユーザーの「現在地」です。
    - 最終目的地は、効率的なルート上の最後の住所です。出発点には戻りません。
    - 応答は、最適化された住所リストのみを、順番通りに、各住所を改行で区切って返してください。
    - リストの前後には、説明文、タイトル、番号、箇条書き記号（- や * など）、\`\`\` のようなマークダウン記号など、余分なテキストを一切含めないでください。純粋な住所リストのみを返してください。

    # 応答形式の例
    ## 入力
    住所リスト:
    東京都渋谷区神南２丁目２−１
    東京都港区芝公園４丁目２−８
    東京都千代田区千代田１−１

    ## 期待される応答
    東京都港区芝公園４丁目２−８
    東京都千代田区千代田１−１
    東京都渋谷区神南２丁目２−１

    # 実際のタスク
    以下の住所リストから最適なルートを生成してください。
    住所リスト:
    ${addressList}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: location ? {
          retrievalConfig: {
            latLng: {
              latitude: location.latitude,
              longitude: location.longitude,
            }
          }
        } : undefined,
      },
    });

    let rawText = response.text.trim();

    // Handle markdown code blocks
    if (rawText.startsWith('```') && rawText.endsWith('```')) {
      rawText = rawText.substring(3, rawText.length - 3).trim();
    }
    
    const cleanedLines = rawText
      .split('\n')
      .map(line => line.trim().replace(/^(?:\d+\.?\s*|-\s*|\*\s*)/, '').trim())
      .filter(line => line.length > 0);

    // Filter out conversational filler by ensuring the returned lines correspond to the input addresses.
    const optimizedAddresses = cleanedLines.filter(line => 
      addresses.some(inputAddr => line.includes(inputAddr.trim()))
    );

    // If the strict filter failed (e.g., model heavily reformatted addresses), fall back to the cleaned list.
    const finalRoute = optimizedAddresses.length >= 2 ? optimizedAddresses : cleanedLines;

    if (finalRoute.length < 2) {
      console.error("Failed to parse a valid route from the model's response.", {
        rawResponse: response.text,
        cleanedLines,
        finalRoute,
      });
      throw new Error("モデルが有効なルートを返しませんでした。住所を確認し、再度お試しください。");
    }
    
    const waypoints = finalRoute.slice(0, -1).map(addr => encodeURIComponent(addr)).join('|');
    const destination = encodeURIComponent(finalRoute[finalRoute.length - 1]);
    
    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=My+Location&destination=${destination}&waypoints=${waypoints}`;

    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks as GroundingChunk[] || [];

    return {
      route: finalRoute,
      googleMapsUrl,
      sources,
    };
  } catch (error) {
    console.error("Gemini API から最適ルートの取得中にエラーが発生しました:", error);
    if (error instanceof Error) {
        // If it's the custom error from the response parsing, re-throw it as is.
        if (error.message.includes("モデルが有効なルートを返しませんでした")) {
            throw error;
        }
        // For all other errors, throw a generic message.
        throw new Error(`最適ルートの取得に失敗しました。時間をおいて再度お試しください。`);
    }
    throw new Error("不明なエラーが発生しました。");
  }
};

export const getAddressFromDescription = async (
  description: string,
  location: UserLocation | null
): Promise<string> => {
  const prompt = `
    以下の場所や説明に最も一致する完全な住所を一つだけ返してください。
    応答には、説明や前置き、マークダウン記号などを一切含めず、住所の文字列のみを含めてください。

    場所の説明: "${description}"
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: location ? {
          retrievalConfig: {
            latLng: {
              latitude: location.latitude,
              longitude: location.longitude,
            }
          }
        } : undefined,
      },
    });

    const address = response.text.trim();
    if (!address) {
      throw new Error("有効な住所が見つかりませんでした。");
    }

    return address;

  } catch (error) {
    console.error("住所の検索中にエラーが発生しました:", error);
    throw new Error(`「${description}」の住所が見つかりませんでした。より具体的な説明で再度お試しください。`);
  }
};