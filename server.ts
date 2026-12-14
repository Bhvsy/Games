import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Low-latency tactical tip endpoint using gemini-3.5-flash-lite
  app.post('/api/ai/quick-tip', async (req, res) => {
    try {
      const { gameTitle, score, bestScore, reason, question } = req.body ?? {};
      const safeTitle = String(gameTitle || 'BHVSY ARCADE').slice(0, 80);
      const safeScore = Number.isFinite(Number(score)) ? Number(score) : 0;
      const safeBest = Number.isFinite(Number(bestScore)) ? Number(bestScore) : 0;
      const safeReason = String(reason || '').slice(0, 160);
      const safeQuestion = String(question || '').slice(0, 280);

      const ai = getAiClient();
      const prompt = safeQuestion
        ? `Game: ${safeTitle}. Player question: "${safeQuestion}". Current best score: ${safeBest}. Give a crisp, actionable 2-3 sentence arcade strategy tip.`
        : `Game: ${safeTitle}. Latest score: ${safeScore} (Best: ${safeBest}).${safeReason ? ` Outcome: ${safeReason}.` : ''} Give a punchy 2-sentence coaching tip to beat their high score next run.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          systemInstruction:
            'You are the ultra-fast arcade tactic coach inside BHVSY ARCADE (created by Bhavishya Parjapati). Keep responses under 55 words, direct, practical, and zero fluff.',
        },
      });

      res.json({
        model: 'gemini-3.5-flash-lite',
        text: (response.text ?? '').trim() || 'Stay focused on rhythm and anticipate obstacles two beats ahead.',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to reach Gemini quick-tip service.';
      console.error('Quick tip API error:', message);
      res.status(502).json({ error: message });
    }
  });

  // Deep cognitive & strategy analysis using gemini-4-carbon with ThinkingLevel.HIGH
  app.post('/api/ai/deep-coach', async (req, res) => {
    try {
      const { playerStats, focusPrompt } = req.body ?? {};
      const safePrompt = String(
        focusPrompt || 'Analyze my arcade profile and build a personalized 3-step skill improvement plan.'
      ).slice(0, 500);
      const summary = JSON.stringify(playerStats || {}).slice(0, 2000);

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-carbon',
        contents: `Player Profile Telemetry (BHVSY ARCADE by Bhavishya Parjapati):\n${summary}\n\nRequest: ${safePrompt}`,
        config: {
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
          systemInstruction:
            'You are a grandmaster esports & cognitive psychology performance coach for BHVSY ARCADE. Analyze the player stats deeply and deliver a clear, structured coaching breakdown (Strengths, Bottlenecks, and a concrete 3-Drill Training Plan across specific games in the catalog). Keep it concise and crisp (under 240 words).',
        },
      });

      res.json({
        model: 'gemini-4-carbon',
        thinkingLevel: 'HIGH',
        text: (response.text ?? '').trim(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to run deep coaching analysis.';
      console.error('Deep coach API error:', message);
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BHVSY ARCADE server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
