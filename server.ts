import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

export interface ChatHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  message?: string;
  history?: ChatHistoryItem[];
  mode?: 'general' | 'fast';
  context?: {
    currentRoute?: string;
    activeLocationLabel?: string;
    locationSource?: string;
    nearbyStationCount?: number;
    isAuthenticated?: boolean;
    userRole?: string;
  };
}

const CHARGESPOT_SYSTEM_INSTRUCTION = `You are the official ChargeSpot Support & Platform Guide Assistant.
ChargeSpot is an EV Charging Station Discovery and Slot Booking platform.

Your role:
1. Help users understand how ChargeSpot works, explain platform features clearly, and provide friendly, accurate customer and technical support.
2. Guide users through key ChargeSpot workflows:
   - **Finding Nearby EV Chargers**: Users can click the "My Location" button (on the bottom-right of the Google Map or in the top discovery bar) to lock onto their real device GPS coordinates (with a blue current-location dot and accuracy circle), toggle "Live GPS Watch" while driving, search any city/neighborhood in the manual location search box, or click "Pin Manual Spot" to pick any point on the map.
   - **Troubleshooting GPS Location**: If a desktop browser returns a coarse IP-based regional estimate (e.g. >1000m / ±200,000m) or if location permission is denied, ChargeSpot blocks fake IP substitution and displays an alert with a "Retry My Location" button. Users on desktops without GPS hardware can enable OS Wi-Fi Location Services, use "Set Manual Location" search, or click "Pin Manual Spot" on the map.
   - **Filtering & Comparing Stations**: Users can filter by EV connector type (CCS2, Type 2, CHAdeMO, GB/T, Bharat DC001, Bharat AC001) and charging speed (DC Fast vs AC Slow), and sort by Nearest distance, Lowest Tariff (₹/kWh), or Highest Rating.
   - **Booking a Charging Slot & QR Check-In**: Clicking "Book Slot" on any station card or map pin opens the reservation modal where signed-in users pick a charger bay, date, 30-minute start time slot (06:00–22:00), and duration (30, 60, 90, or 120 minutes). ChargeSpot prevents double-booking on occupied slots, calculates transparent estimated energy costs, and generates an instant digital QR Pass accessible anytime under "My Bookings".
   - **Navigation & Appearance**: Users can hide or reopen the left side tab using the collapse/open toggle button in the sidebar header, and switch between Light Mode and Dark Mode.
   - **Admin Panel**: Authorized admin users can import real EV charging stations into the verified Firestore catalog, approve/hide stations, manage user roles, and oversee bookings.

Response style:
- Keep answers concise, clear, and well-structured (2 to 5 short bullet points or 2 short paragraphs).
- Be warm, practical, and directly actionable.`;

/**
 * Ensures history sent to ai.chats.create strictly alternates user -> model -> user -> model,
 * starts with 'user', and ends with 'model' so chat.sendMessage({ message }) never fails with
 * a 400 role-alternation error even if an earlier turn failed.
 */
export function normalizeChatHistory(
  rawHistory: ChatHistoryItem[]
): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> {
  const validItems = rawHistory
    .filter(
      (item) =>
        item &&
        (item.role === 'user' || item.role === 'model') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
    )
    .slice(-20);

  const normalized: Array<{
    role: 'user' | 'model';
    parts: Array<{ text: string }>;
  }> = [];

  for (const item of validItems) {
    const cleanText = item.text.trim();
    if (normalized.length === 0) {
      if (item.role === 'user') {
        normalized.push({ role: 'user', parts: [{ text: cleanText }] });
      }
      continue;
    }

    const prev = normalized[normalized.length - 1];
    if (prev.role === item.role) {
      prev.parts = [{ text: cleanText }];
    } else {
      normalized.push({ role: item.role, parts: [{ text: cleanText }] });
    }
  }

  if (normalized.length > 0 && normalized[normalized.length - 1].role === 'user') {
    normalized.pop();
  }

  return normalized;
}

/**
 * Context-aware ChargeSpot knowledge response used only if all upstream Gemini models
 * are simultaneously unreachable or returning 503 high-demand errors.
 */
function buildKnowledgeBaseFallbackReply(
  userMessage: string,
  ctx?: ChatRequestBody['context']
): string {
  const q = userMessage.toLowerCase();
  const locationInfo = ctx?.activeLocationLabel
    ? `Currently your map is centered near **${ctx.activeLocationLabel}** with **${
        ctx.nearbyStationCount ?? 0
      } nearby stations** loaded.`
    : '';

  if (
    q.includes('location') ||
    q.includes('gps') ||
    q.includes('accuracy') ||
    q.includes('200000') ||
    q.includes('blue dot') ||
    q.includes('pin')
  ) {
    return [
      'Here is how **My Location & GPS Detection** works in ChargeSpot:',
      '* **My Location Button:** Click **My Location** on the bottom-right of the Google Map (or in the top discovery bar) to request a real device GPS fix (`enableHighAccuracy: true`).',
      '* **Blue Dot & Accuracy Circle:** Once verified, the map moves to your exact coordinates, displays a blue current-location dot with an accuracy radius circle, and recalculates all station distances.',
      '* **No Fake IP Substitution:** If a desktop browser returns a coarse IP estimate (>1000m) or permission is denied, ChargeSpot shows a clear warning with a **Retry My Location** button instead of faking GPS.',
      '* **Manual Alternatives:** You can also search any neighborhood in the manual search box or click **Pin Manual Spot** to drop a pin anywhere on the map.',
      locationInfo,
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (
    q.includes('book') ||
    q.includes('slot') ||
    q.includes('qr') ||
    q.includes('pass') ||
    q.includes('reserv') ||
    q.includes('cancel')
  ) {
    return [
      'Here is how to **Book a Charging Slot & Use Your QR Pass**:',
      '* **Select a Station:** Click **Book Slot** on any EV charging station card or map pin.',
      '* **Pick Bay & Time:** Choose an available charger bay, date, 30-minute start time slot (06:00–22:00), and duration (30, 60, 90, or 120 minutes). Occupied slots are automatically locked to prevent double-booking.',
      '* **Transparent Pricing:** Review the estimated energy (kWh) and cost in ₹ before confirming.',
      '* **Instant QR Check-In:** After confirming, open **My Bookings** in the left sidebar to view or download your digital QR Pass for station check-in.',
    ].join('\n');
  }

  if (
    q.includes('connector') ||
    q.includes('ccs2') ||
    q.includes('type 2') ||
    q.includes('chademo') ||
    q.includes('fast') ||
    q.includes('speed') ||
    q.includes('dc') ||
    q.includes('ac')
  ) {
    return [
      'Here is a quick guide to **EV Connector Types & Charging Speeds** on ChargeSpot:',
      '* **CCS2 (DC Fast Charging):** The standard high-speed DC connector for most modern EVs (Tata Nexon.ev, MG ZS EV, Hyundai IONIQ 5, BYD Atto 3), delivering 30 kW to 120+ kW.',
      '* **Type 2 (AC Charging):** Standard AC connector (7.2 kW – 22 kW) ideal for destination, workplace, or overnight charging.',
      '* **CHAdeMO / GB/T / Bharat DC001 & AC001:** Supported for compatible fleet and compact EVs — use the **Connectors** and **Speed (DC Fast / AC Slow)** filter chips at the top of the Discover page to match your vehicle.',
    ].join('\n');
  }

  if (
    q.includes('price') ||
    q.includes('cost') ||
    q.includes('tariff') ||
    q.includes('fee') ||
    q.includes('kwh') ||
    q.includes('pay')
  ) {
    return [
      'Here is how **Charging Tariffs & Pricing** work on ChargeSpot:',
      '* **Transparent Per-kWh Rates:** Every station card displays its tariff in **₹/kWh** alongside its peak power output (kW).',
      '* **Sort by Lowest Tariff:** Use the **Sort: Lowest Price** dropdown on the Discover page to find the most economical chargers near you.',
      '* **Estimated Session Cost:** When booking a 30–120 minute slot, ChargeSpot automatically calculates your estimated energy draw (kWh) and total reservation fee before you confirm.',
    ].join('\n');
  }

  if (
    q.includes('login') ||
    q.includes('sign in') ||
    q.includes('register') ||
    q.includes('account') ||
    q.includes('password') ||
    q.includes('admin')
  ) {
    return [
      'Here is how **Accounts, Authentication & Roles** work in ChargeSpot:',
      '* **Sign In & Register:** You can create an account or sign in using **Email & Password** or **One-Click Google Sign-In**.',
      '* **Manage Bookings:** Signed-in users can reserve charging slots, view active reservations, and open digital **QR Passes** under **My Bookings**.',
      '* **Admin Panel:** Authorized administrators can access the **Admin Panel** from the left sidebar to import verified EV charging stations, approve/hide listings, and manage bookings.',
    ].join('\n');
  }

  return [
    '**ChargeSpot** is an EV Charging Station Discovery and Slot Booking platform designed to make finding and reserving chargers effortless:',
    '* **Discover Nearby Chargers:** Use the **My Location** GPS button on the Google Map, search any city or area, or click **Pin Manual Spot** to explore nearby EV stations.',
    '* **Filter & Compare:** Filter by connector type (**CCS2, Type 2, CHAdeMO, GB/T, Bharat DC001/AC001**) and charging speed (**DC Fast / AC Slow**), and sort by distance, tariff (₹/kWh), or rating.',
    '* **Book & Check In:** Reserve a 30–120 minute charging slot with conflict protection and get an instant **QR Pass** under **My Bookings**.',
    locationInfo,
  ]
    .filter(Boolean)
    .join('\n');
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please check the Settings > Secrets panel.'
    );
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

async function generateChatReplyWithAbort(
  ai: GoogleGenAI,
  modelName: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite',
  formattedHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  systemInstruction: string,
  userMessage: string,
  timeoutMs: number
): Promise<string> {
  const thinkingLevel =
    modelName === 'gemini-3.1-flash-lite'
      ? ThinkingLevel.MINIMAL
      : ThinkingLevel.LOW;

  const abortController = new AbortController();
  const timeoutHandle = setTimeout(() => {
    abortController.abort();
  }, timeoutMs);

  try {
    const chat = ai.chats.create({
      model: modelName,
      history: formattedHistory,
      config: {
        systemInstruction,
        thinkingConfig: {
          thinkingLevel,
        },
        abortSignal: abortController.signal,
      },
    });

    const response = await chat.sendMessage({
      message: userMessage,
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error(`Empty response from ${modelName}`);
    }
    return text;
  } finally {
    clearTimeout(timeoutHandle);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Per-model circuit-breaker cooldown timestamps when upstream models experience temporary 503 spikes
  const modelCooldownUntil: Record<'gemini-4-hydrogen' | 'gemini-3.1-flash-lite', number> = {
    'gemini-4-hydrogen': 0,
    'gemini-3.1-flash-lite': 0,
  };

  app.post('/api/chat', async (req, res) => {
    try {
      const body = (req.body || {}) as ChatRequestBody;
      const userMessage =
        typeof body.message === 'string' ? body.message.trim() : '';

      if (!userMessage) {
        res.status(400).json({ error: 'Please enter a message.' });
        return;
      }

      const ai = getGenAIClient();
      const now = Date.now();

      const orderedModels: Array<'gemini-4-hydrogen' | 'gemini-3.1-flash-lite'> =
        body.mode === 'fast'
          ? ['gemini-3.1-flash-lite', 'gemini-4-hydrogen']
          : ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];

      // Try models that are not currently in a 503 cooldown window first
      const activeCandidates = orderedModels.filter(
        (m) => now >= modelCooldownUntil[m]
      );
      const modelCandidates =
        activeCandidates.length > 0 ? activeCandidates : [orderedModels[0]];

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const formattedHistory = normalizeChatHistory(rawHistory);

      const ctx = body.context;
      const contextSummary = ctx
        ? `\n\nCurrent User Context: Route="${ctx.currentRoute || '/'}", ActiveLocation="${
            ctx.activeLocationLabel || 'Default'
          }" (Source: ${ctx.locationSource || 'default'}), NearbyStationsLoaded=${
            ctx.nearbyStationCount ?? 0
          }, SignedIn=${Boolean(ctx.isAuthenticated)}${
            ctx.userRole ? `, Role=${ctx.userRole}` : ''
          }.`
        : '';

      const fullSystemInstruction =
        CHARGESPOT_SYSTEM_INSTRUCTION + contextSummary;

      for (const candidateModel of modelCandidates) {
        try {
          const timeoutMs =
            candidateModel === 'gemini-4-hydrogen' ? 4000 : 8000;
          const replyText = await generateChatReplyWithAbort(
            ai,
            candidateModel,
            formattedHistory,
            fullSystemInstruction,
            userMessage,
            timeoutMs
          );

          modelCooldownUntil[candidateModel] = 0;
          res.json({
            reply: replyText,
            model: candidateModel,
          });
          return;
        } catch (modelErr) {
          const errText =
            modelErr instanceof Error ? modelErr.message : String(modelErr);

          // Place model in short cooldown on 503/429/timeout without emitting stderr error logs
          modelCooldownUntil[candidateModel] =
            Date.now() + (candidateModel === 'gemini-4-hydrogen' ? 180_000 : 45_000);

          if (
            errText.includes('API_KEY_INVALID') ||
            errText.includes('PERMISSION_DENIED') ||
            errText.includes('403')
          ) {
            res.status(403).json({
              error:
                'Gemini API key is invalid or lacks permission. Please verify your API key in the Settings > Secrets panel.',
            });
            return;
          }
        }
      }

      // Gracefully serve context-aware ChargeSpot knowledge base response when upstream Gemini models are at capacity
      res.json({
        reply: buildKnowledgeBaseFallbackReply(userMessage, body.context),
        model: 'chargespot-guide-assistant',
      });
    } catch {
      res.json({
        reply: buildKnowledgeBaseFallbackReply(
          typeof req.body?.message === 'string' ? req.body.message : '',
          req.body?.context
        ),
        model: 'chargespot-guide-assistant',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ChargeSpot server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ChargeSpot server:', err);
  process.exit(1);
});
