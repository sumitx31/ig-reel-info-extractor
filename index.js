require('dotenv').config();
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { GoogleGenAI, Type } = require('@google/genai');

const app = express();
const prisma = new PrismaClient();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.use(express.json());

async function fetchReelFromApify(reelUrl) {
  const endpoint = `https://api.apify.com/v2/actors/apify~instagram-reel-scraper/run-sync-get-dataset-items?token=${process.env.APIFY_TOKEN}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: [reelUrl],
      resultsLimit: 1,
    }),
  });

  if (!response.ok) {
    throw new Error(`Apify API error: ${response.status}`);
  }

  const items = await response.json();
  const raw = items[0];
  if (!raw) {
    throw new Error('No reel data returned. Make sure the Reel is public.');
  }

  return {
    url: raw.url || reelUrl,
    author: raw.ownerUsername || 'unknown',
    videoUrl: raw.videoUrl || null,
    caption: raw.caption || '',
  };
}


async function extractContentWithGemini(videoUrl, caption) {
  const parts = [];

  if (videoUrl) {
    const videoRes = await fetch(videoUrl);
    if (videoRes.ok) {
      const arrayBuffer = await videoRes.arrayBuffer();
      parts.push({
        inlineData: {
          mimeType: 'video/mp4',
          data: Buffer.from(arrayBuffer).toString('base64'),
        },
      });
    }
  }

  parts.push({
    text: `Analyze this Instagram Reel video and its caption. Extract all useful information into structured JSON.\n\nCaption: ${caption}`,
  });

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: parts,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Short descriptive title of the Reel' },
          category: { type: Type.STRING, description: 'e.g., Recipe, Travel, Tech, Fitness, Education' },
          summary: { type: Type.STRING, description: '2-3 sentence summary of the main information' },
          keyPoints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Actionable steps, ingredients, places, or tips mentioned',
          },
          onScreenText: { type: Type.STRING, description: 'Important text shown on screen' },
          spokenTranscript: { type: Type.STRING, description: 'Brief transcript of what is spoken' },
        },
        required: ['title', 'category', 'summary', 'keyPoints'],
      },
    },
  });

  return JSON.parse(response.text);
}


app.post('/api/reels', async (req, res) => {
  const { url } = req.body;

  if (!url || !url.includes('instagram.com')) {
    return res.status(400).json({ error: 'Please provide a valid Instagram Reel URL.' });
  }

  try {
    const scraped = await fetchReelFromApify(url);
    const extractedContent = await extractContentWithGemini(scraped.videoUrl, scraped.caption);

    const savedReel = await prisma.reel.upsert({
      where: { url: scraped.url },
      update: {
        author: scraped.author,
        extractedContent,
      },
      create: {
        url: scraped.url,
        author: scraped.author,
        extractedContent,
      },
      select: {
        url: true,
        author: true,
        extractedContent: true,
      },
    });

    res.status(201).json(savedReel);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  }
});


app.get('/api/reels', async (req, res) => {
  try {
    const reels = await prisma.reel.findMany({
      orderBy: { id: 'desc' },
      select: {
        url: true,
        author: true,
        extractedContent: true,
      },
    });
    res.json(reels);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch reels.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
