import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Thiếu cấu hình GEMINI_API_KEY trên máy chủ.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 500, message: raw };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API key Gemini không hợp lệ hoặc thiếu quyền truy cập. Vui lòng kiểm tra trong mục Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Đã vượt giới hạn lượt gọi Gemini API tạm thời. Vui lòng thử lại sau ít phút.',
    };
  }
  return {
    status: 500,
    message: `Không thể xử lý yêu cầu AI: ${raw}`,
  };
}

const app = express();
app.use(express.json({ limit: '4mb' }));

app.post('/api/handwriting/evaluate', async (req: Request, res: Response) => {
  try {
    const body = req.body as { imageBase64?: unknown; targetCharacter?: unknown };
    const targetCharacter = typeof body.targetCharacter === 'string' ? body.targetCharacter.trim() : '';
    const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';

    if (!targetCharacter || targetCharacter.length > 20) {
      res.status(400).json({ error: 'Chữ Hán mục tiêu không hợp lệ.' });
      return;
    }

    const base64Data = rawImage.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    if (!base64Data || base64Data.length < 100 || base64Data.length > 3_000_000) {
      res.status(400).json({ error: 'Ảnh chữ viết tay không hợp lệ hoặc quá trống.' });
      return;
    }

    const ai = getGeminiClient();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: base64Data,
            },
          },
          {
            text: `Mục tiêu cần viết là: "${targetCharacter}". Hãy nhận diện chữ Hán viết tay trong ảnh (có thể là 1 chữ đơn hoặc từ ghép nhiều chữ), so sánh với mục tiêu và đưa ra nhận xét ngắn gọn bằng tiếng Việt.`,
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: [
          'Bạn là trợ lý nhận diện và góp ý chữ viết tay Hán tự giản thể cho người mới học.',
          'Luôn trả lời bằng tiếng Việt ngắn gọn, thân thiện, thực tế.',
          'QUY TẮC TRUNG THỰC TUYỆT ĐỐI:',
          '1. Bạn chỉ nhìn thấy ảnh tĩnh cuối cùng, tuyệt đối KHÔNG giả vờ đánh giá thứ tự nét (bút thuận) hay chiều đưa bút.',
          '2. Tuyệt đối KHÔNG bịa đặt điểm số (không chấm 8/10, 90% hay thang điểm).',
          '3. Nếu ảnh trống, quá mờ, nét rời rạc hoặc không nhận ra chữ Hán rõ ràng: đặt isUnclear = true, isCorrect = false, recognizedCharacter = "Không rõ", structureFeedback = "Chưa rõ nét", và mời người học viết lại rõ ràng hơn.',
          '4. Chỉ đặt isCorrect = true khi chữ viết tay trong ảnh nhận diện được rõ ràng khớp với mục tiêu.',
          '5. Đánh giá "structureFeedback" ngắn gọn như: "Cân đối", "Khá tốt", "Cần chỉnh tỉ lệ", hoặc "Chưa rõ nét".',
          '6. "comment" nêu nhận xét cụ thể về hình dáng, tỉ lệ các bộ phận trong ảnh. "suggestion" đưa ra 1 gợi ý thực tế để viết cân đối hơn.',
        ].join('\n'),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recognizedCharacter: {
              type: Type.STRING,
              description: 'Chữ Hán hoặc từ ghép nhận diện được từ ảnh, hoặc "Không rõ" nếu không đọc được.',
            },
            isUnclear: {
              type: Type.BOOLEAN,
              description: 'True nếu hình viết quá mờ, trống hoặc không nhận diện được chữ Hán.',
            },
            isCorrect: {
              type: Type.BOOLEAN,
              description: 'True chỉ khi chữ nhận diện khớp chính xác với mục tiêu.',
            },
            structureFeedback: {
              type: Type.STRING,
              description: 'Đánh giá ngắn gọn về cấu trúc/bố cục hình ảnh, ví dụ: Khá tốt.',
            },
            comment: {
              type: Type.STRING,
              description: 'Nhận xét trực quan về tỉ lệ hoặc nét chữ trong ảnh.',
            },
            suggestion: {
              type: Type.STRING,
              description: 'Gợi ý cụ thể giúp chữ cân đối và rõ ràng hơn.',
            },
          },
          required: [
            'recognizedCharacter',
            'isUnclear',
            'isCorrect',
            'structureFeedback',
            'comment',
            'suggestion',
          ],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as {
      recognizedCharacter?: string;
      isUnclear?: boolean;
      isCorrect?: boolean;
      structureFeedback?: string;
      comment?: string;
      suggestion?: string;
    };

    const isUnclear = Boolean(parsed.isUnclear);
    const recognizedCharacter = String(parsed.recognizedCharacter || (isUnclear ? 'Không rõ' : '')).slice(0, 40) || 'Không rõ';
    const isCorrect = !isUnclear && (Boolean(parsed.isCorrect) || recognizedCharacter === targetCharacter);

    res.json({
      recognizedCharacter,
      isUnclear,
      isCorrect,
      structureFeedback: String(parsed.structureFeedback || (isUnclear ? 'Chưa rõ nét' : 'Khá tốt')).slice(0, 300),
      comment: String(parsed.comment || 'Chưa thể phân tích chi tiết hình ảnh này.').slice(0, 600),
      suggestion: String(parsed.suggestion || 'Hãy viết lại chậm rãi và rõ nét hơn trong khung.').slice(0, 600),
    });
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not Found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HANZI LAB server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
