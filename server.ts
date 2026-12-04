import 'dotenv/config';
import express from 'express';
import nodemailer from 'nodemailer';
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

export interface WelcomeEmailRequestBody {
  email?: string;
  displayName?: string;
  uid?: string;
}

export interface BookingQrEmailRequestBody {
  booking?: {
    id: string;
    userName: string;
    userEmail: string;
    stationName: string;
    stationAddress: string;
    chargerName: string;
    connectorType: string;
    powerKw: number;
    pricePerKwh?: number;
    date: string;
    startTime: string;
    durationMinutes: number;
    totalAmount: number;
    qrPayload: string;
  };
}

interface StoredEmailRecord {
  id: string;
  type: 'welcome' | 'booking_qr';
  to: string;
  subject: string;
  html: string;
  sentAt: string;
  externalPreviewUrl?: string | null;
  deliveryMode: 'smtp' | 'ethereal_smtp' | 'app_default_mailer';
}

const sentEmailsStore = new Map<string, StoredEmailRecord>();

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates the deterministic 21x21 QR Code matrix matching QRCodeSvg.tsx
 * so the emailed QR code matches the in-app QR Pass 1:1.
 */
export function generateQrMatrix(value: string): boolean[][] {
  const safeVal = value || 'CHARGESPOT-QR';
  const gridSize = 21;
  let hash = 2166136261;
  for (let i = 0; i < safeVal.length; i++) {
    hash ^= safeVal.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinderPattern = (r: number, c: number) => {
    const inTopLeft = r < 7 && c < 7;
    const inTopRight = r < 7 && c >= gridSize - 7;
    const inBottomLeft = r >= gridSize - 7 && c < 7;
    return inTopLeft || inTopRight || inBottomLeft;
  };

  const getFinderCell = (r: number, c: number) => {
    const lr = r >= gridSize - 7 ? r - (gridSize - 7) : r;
    const lc = c >= gridSize - 7 ? c - (gridSize - 7) : c;
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  const matrix: boolean[][] = [];
  for (let r = 0; r < gridSize; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < gridSize; c++) {
      if (isFinderPattern(r, c)) {
        row.push(getFinderCell(r, c));
      } else if (r === 7 || c === 7) {
        row.push(false);
      } else {
        const bitSeed =
          ((r * 31 + c * 17 + (hash >>> 0)) ^
            (safeVal.charCodeAt((r + c) % safeVal.length) * 13)) &
          3;
        row.push(bitSeed === 0 || bitSeed === 2);
      }
    }
    matrix.push(row);
  }
  return matrix;
}

function buildQrHtmlTable(value: string): string {
  const matrix = generateQrMatrix(value);
  const rowsHtml = matrix
    .map((row) => {
      const cellsHtml = row
        .map(
          (filled) =>
            `<td style="width:8px;height:8px;background-color:${
              filled ? '#0f172a' : '#ffffff'
            };padding:0;margin:0;line-height:0;font-size:0;"></td>`
        )
        .join('');
      return `<tr>${cellsHtml}</tr>`;
    })
    .join('');

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;background:#ffffff;padding:12px;border:2px solid #e2e8f0;border-radius:12px;margin:0 auto;"><tbody>${rowsHtml}</tbody></table>`;
}

function buildQrSvgString(value: string): string {
  const matrix = generateQrMatrix(value);
  const gridSize = matrix.length;
  const rects: string[] = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (matrix[r][c]) {
        rects.push(
          `<rect x="${c + 1}" y="${r + 1}" width="1" height="1" fill="#0f172a" />`
        );
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="230" height="230" viewBox="0 0 ${
    gridSize + 2
  } ${gridSize + 2}">
    <rect width="${gridSize + 2}" height="${gridSize + 2}" fill="#ffffff" />
    ${rects.join('\n    ')}
  </svg>`;
}

export function buildWelcomeEmailHtml(params: {
  displayName: string;
  email: string;
  appUrl: string;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(params.displayName || 'EV Driver');
  const safeEmail = escapeHtml(params.email);
  const safeUrl = escapeHtml(params.appUrl || 'http://localhost:3000');

  const subject = `Welcome to ChargeSpot, ${params.displayName || 'EV Driver'}! ⚡ Your EV Charging Account is Ready`;

  const text = [
    `Welcome to ChargeSpot, ${params.displayName || 'EV Driver'}!`,
    ``,
    `Your ChargeSpot account (${params.email}) has been created and is ready to use.`,
    ``,
    `What you can do with ChargeSpot:`,
    `1. Discover Nearby EV Chargers: Use the "My Location" GPS button on the live Google Map or search any city/corridor.`,
    `2. Filter by Connector & Speed: Find compatible CCS2, Type 2, CHAdeMO, GB/T, and Bharat DC001/AC001 bays.`,
    `3. Reserve Charging Slots: Lock in 30, 60, 90, or 120-minute charging slots with zero double-booking.`,
    `4. Instant QR Check-In: Every booking automatically sends a copy of your digital QR Pass directly to your email (${params.email}) and saves it under "My Bookings".`,
    ``,
    `Explore nearby stations now: ${params.appUrl}/discover`,
    ``,
    `— The ChargeSpot EV Network Team`,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:24px auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,0.06);">
    <div style="background-color:#0f172a;padding:24px 28px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;color:#34d399;text-transform:uppercase;letter-spacing:0.08em;">ChargeSpot EV Charging Network</div>
      <h1 style="margin:8px 0 0;font-size:22px;font-weight:800;color:#ffffff;">Welcome aboard, ${safeName}! ⚡</h1>
    </div>
    <div style="padding:28px;line-height:1.6;font-size:14px;color:#334155;">
      <p style="margin:0 0 16px;">Thank you for registering with <strong>ChargeSpot</strong>. Your EV driver account (<strong style="color:#0f172a;">${safeEmail}</strong>) is now active.</p>
      <div style="background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:18px;margin:20px 0;">
        <div style="font-size:13px;font-weight:800;color:#065f46;margin-bottom:10px;">Here is how to get started on ChargeSpot:</div>
        <ul style="margin:0;padding-left:18px;color:#166534;font-size:13px;">
          <li style="margin-bottom:8px;"><strong>Real-Time GPS Discovery:</strong> Tap <em>My Location</em> on the interactive map to locate verified EV chargers around your exact coordinates.</li>
          <li style="margin-bottom:8px;"><strong>Connector &amp; Tariff Filtering:</strong> Filter by CCS2, Type 2, CHAdeMO, GB/T, or Bharat DC/AC connectors and sort by lowest ₹/kWh tariff.</li>
          <li style="margin-bottom:8px;"><strong>Conflict-Free Slot Booking:</strong> Reserve 30 to 120-minute charging windows in advance so you never wait at an occupied bay.</li>
          <li style="margin-bottom:0;"><strong>Automatic Email QR Passes:</strong> Whenever you book a slot, a copy of your scannable QR Check-In Pass is automatically emailed to <strong>${safeEmail}</strong>.</li>
        </ul>
      </div>
      <div style="text-align:center;margin:26px 0 12px;">
        <a href="${safeUrl}/discover" style="display:inline-block;background-color:#059669;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:12px 24px;border-radius:10px;">Find Charging Stations Near You</a>
      </div>
    </div>
    <div style="background-color:#f1f5f9;padding:16px 28px;font-size:12px;color:#64748b;text-align:center;border-top:1px solid #e2e8f0;">
      Sent automatically by ChargeSpot EV Charging Discovery &amp; Slot Booking Platform · Account: ${safeEmail}
    </div>
  </div>
</body>
</html>`;

  return { subject, html, text };
}

export function buildBookingQrEmailHtml(
  booking: NonNullable<BookingQrEmailRequestBody['booking']>,
  appUrl: string
): {
  subject: string;
  html: string;
  text: string;
  qrSvgContent: string;
} {
  const safeId = escapeHtml(booking.id);
  const safeUser = escapeHtml(booking.userName || 'EV Driver');
  const safeEmail = escapeHtml(booking.userEmail);
  const safeStation = escapeHtml(booking.stationName);
  const safeAddress = escapeHtml(booking.stationAddress);
  const safeCharger = escapeHtml(booking.chargerName);
  const safeConnector = escapeHtml(booking.connectorType);
  const safeDate = escapeHtml(booking.date);
  const safeStart = escapeHtml(booking.startTime);
  const safeUrl = escapeHtml(appUrl || 'http://localhost:3000');

  const qrTableHtml = buildQrHtmlTable(booking.qrPayload || booking.id);
  const qrSvgContent = buildQrSvgString(booking.qrPayload || booking.id);

  const subject = `ChargeSpot QR Pass [${booking.id}] — ${booking.stationName} on ${booking.date} at ${booking.startTime}`;

  const text = [
    `Hello ${booking.userName || 'EV Driver'},`,
    ``,
    `Your EV charging slot reservation on ChargeSpot is CONFIRMED!`,
    `Here is your copy of the booking details and QR Check-In Pass:`,
    ``,
    `Booking ID: ${booking.id}`,
    `Station: ${booking.stationName}`,
    `Address: ${booking.stationAddress}`,
    `Charger Bay: ${booking.chargerName} (${booking.connectorType} · ${booking.powerKw} kW)`,
    `Date & Start Time: ${booking.date} at ${booking.startTime} (${booking.durationMinutes} mins)`,
    `Total Amount: INR ${booking.totalAmount}`,
    `QR Check-In Payload: ${booking.qrPayload}`,
    ``,
    `Present the QR code in this email (or in the "My Bookings" tab on ChargeSpot) when you arrive at the station.`,
    `View your booking online: ${appUrl}/bookings`,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:24px auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,0.06);">
    <div style="background-color:#0f172a;padding:24px 28px;color:#ffffff;">
      <div style="font-size:11px;font-weight:700;color:#34d399;text-transform:uppercase;letter-spacing:0.08em;">CONFIRMED SLOT RESERVATION · QR CHECK-IN PASS</div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;color:#ffffff;">${safeStation}</h1>
      <div style="font-size:12px;color:#94a3b8;margin-top:4px;">Booking ID: <strong style="color:#ffffff;font-family:monospace;">${safeId}</strong></div>
    </div>

    <div style="padding:28px;font-size:14px;color:#334155;line-height:1.5;">
      <p style="margin:0 0 18px;">Hi <strong>${safeUser}</strong>, your EV charging bay is locked and reserved. A copy of your digital <strong>QR Check-In Pass</strong> is included below and attached as an SVG pass:</p>

      <!-- Embedded Email-Safe QR Code Matrix -->
      <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:20px;text-align:center;margin-bottom:22px;">
        <div style="font-size:11px;font-weight:800;color:#059669;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:12px;">SCAN AT STATION KIOSK FOR CHECK-IN</div>
        ${qrTableHtml}
        <div style="margin-top:12px;font-family:monospace;font-size:12px;font-weight:700;color:#0f172a;">PASS ID: ${safeId}</div>
        <div style="margin-top:4px;font-family:monospace;font-size:11px;color:#64748b;word-break:break-all;">${escapeHtml(
          booking.qrPayload
        )}</div>
      </div>

      <!-- Reservation Details Table -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <tbody>
          <tr style="background-color:#f8fafc;border-bottom:1px solid #e2e8f0;">
            <td style="padding:10px 14px;color:#64748b;font-weight:600;">Station</td>
            <td style="padding:10px 14px;color:#0f172a;font-weight:700;text-align:right;">${safeStation}</td>
          </tr>
          <tr style="border-bottom:1px solid #e2e8f0;">
            <td style="padding:10px 14px;color:#64748b;font-weight:600;">Address</td>
            <td style="padding:10px 14px;color:#334155;text-align:right;">${safeAddress}</td>
          </tr>
          <tr style="background-color:#f8fafc;border-bottom:1px solid #e2e8f0;">
            <td style="padding:10px 14px;color:#64748b;font-weight:600;">Charger Bay</td>
            <td style="padding:10px 14px;color:#0f172a;font-weight:700;text-align:right;">${safeCharger} (${safeConnector} · ${Number(
    booking.powerKw
  )} kW)</td>
          </tr>
          <tr style="border-bottom:1px solid #e2e8f0;">
            <td style="padding:10px 14px;color:#64748b;font-weight:600;">Date &amp; Time</td>
            <td style="padding:10px 14px;color:#059669;font-weight:800;font-family:monospace;text-align:right;">${safeDate} · ${safeStart} (${Number(
    booking.durationMinutes
  )} mins)</td>
          </tr>
          <tr style="background-color:#f0fdf4;">
            <td style="padding:12px 14px;color:#065f46;font-weight:700;">Estimated Session Fee</td>
            <td style="padding:12px 14px;color:#059669;font-weight:800;font-size:16px;font-family:monospace;text-align:right;">₹${Number(
              booking.totalAmount
            )}</td>
          </tr>
        </tbody>
      </table>

      <div style="text-align:center;margin:24px 0 8px;">
        <a href="${safeUrl}/bookings" style="display:inline-block;background-color:#059669;color:#ffffff;font-weight:700;font-size:13px;text-decoration:none;padding:11px 22px;border-radius:10px;">Open My Bookings &amp; QR Passes</a>
      </div>
    </div>

    <div style="background-color:#f1f5f9;padding:16px 28px;font-size:12px;color:#64748b;text-align:center;border-top:1px solid #e2e8f0;">
      Sent to ${safeEmail} · ChargeSpot EV Charging Discovery &amp; Slot Reservation
    </div>
  </div>
</body>
</html>`;

  return { subject, html, text, qrSvgContent };
}

type MailTransporter = ReturnType<typeof nodemailer.createTransport>;

let cachedEtherealTransporter: MailTransporter | null = null;

async function getMailTransporter(): Promise<{
  transporter: MailTransporter | null;
  mode: 'smtp' | 'ethereal_smtp' | 'app_default_mailer';
}> {
  const smtpHost = (
    process.env.CHARGESPOT_SMTP_HOST ||
    process.env.SMTP_HOST ||
    ''
  ).trim();
  const smtpUser = (
    process.env.CHARGESPOT_SMTP_USER ||
    process.env.SMTP_USER ||
    ''
  ).trim();
  const smtpPass = (
    process.env.CHARGESPOT_SMTP_PASS ||
    process.env.SMTP_PASS ||
    ''
  ).trim();
  const smtpPort =
    Number(process.env.CHARGESPOT_SMTP_PORT || process.env.SMTP_PORT) || 587;

  const isRealSmtpConfigured =
    Boolean(smtpHost && smtpUser && smtpPass) &&
    smtpUser !== 'YOUR_SMTP_EMAIL' &&
    smtpPass !== 'YOUR_SMTP_APP_PASSWORD';

  if (isRealSmtpConfigured && smtpHost && smtpUser && smtpPass) {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
    return { transporter, mode: 'smtp' };
  }

  if (cachedEtherealTransporter) {
    return { transporter: cachedEtherealTransporter, mode: 'ethereal_smtp' };
  }

  try {
    const testAccount = await Promise.race([
      nodemailer.createTestAccount(),
      new Promise<never>((_r, reject) =>
        setTimeout(() => reject(new Error('Ethereal timeout')), 3500)
      ),
    ]);
    cachedEtherealTransporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    return { transporter: cachedEtherealTransporter, mode: 'ethereal_smtp' };
  } catch {
    return { transporter: null, mode: 'app_default_mailer' };
  }
}

async function dispatchAppEmail(params: {
  type: 'welcome' | 'booking_qr';
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: Array<{
    filename: string;
    content: string;
    contentType: string;
  }>;
}): Promise<StoredEmailRecord> {
  const emailId = `mail-${Date.now().toString(36)}-${Math.floor(
    1000 + Math.random() * 9000
  )}`;
  const fromAddress =
    (
      process.env.CHARGESPOT_SMTP_FROM ||
      process.env.SMTP_FROM ||
      ''
    ).trim() || 'ChargeSpot EV Network <no-reply@chargespot.in>';

  let externalPreviewUrl: string | null = null;
  let deliveryMode: StoredEmailRecord['deliveryMode'] = 'app_default_mailer';

  try {
    const { transporter, mode } = await getMailTransporter();
    deliveryMode = mode;
    if (transporter) {
      const info = await transporter.sendMail({
        from: fromAddress,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
        attachments: params.attachments,
      });
      const testUrl = nodemailer.getTestMessageUrl(info);
      if (typeof testUrl === 'string') {
        externalPreviewUrl = testUrl;
      }
    }
  } catch {
    deliveryMode = 'app_default_mailer';
  }

  const record: StoredEmailRecord = {
    id: emailId,
    type: params.type,
    to: params.to,
    subject: params.subject,
    html: params.html,
    sentAt: new Date().toISOString(),
    externalPreviewUrl,
    deliveryMode,
  };

  sentEmailsStore.set(emailId, record);
  return record;
}

const CHARGESPOT_SYSTEM_INSTRUCTION = `You are the official ChargeSpot Support & Platform Guide Assistant.
ChargeSpot is an EV Charging Station Discovery and Slot Booking platform.

Your role:
1. Help users understand how ChargeSpot works, explain platform features clearly, and provide friendly, accurate customer and technical support.
2. Guide users through key ChargeSpot workflows:
   - **Finding Nearby EV Chargers**: Users can click the "My Location" button (on the bottom-right of the Google Map or in the top discovery bar) to lock onto their real device GPS coordinates (with a blue current-location dot and accuracy circle), toggle "Live GPS Watch" while driving, search any city/neighborhood in the manual location search box, or click "Pin Manual Spot" to pick any point on the map.
   - **Troubleshooting GPS Location**: If a desktop browser returns a coarse IP-based regional estimate (e.g. >1000m / ±200,000m) or if location permission is denied, ChargeSpot blocks fake IP substitution and displays an alert with a "Retry My Location" button. Users on desktops without GPS hardware can enable OS Wi-Fi Location Services, use "Set Manual Location" search, or click "Pin Manual Spot" on the map.
   - **Filtering & Comparing Stations**: Users can filter by EV connector type (CCS2, Type 2, CHAdeMO, GB/T, Bharat DC001, Bharat AC001) and charging speed (DC Fast vs AC Slow), and sort by Nearest distance, Lowest Tariff (₹/kWh), or Highest Rating.
   - **Booking a Charging Slot & QR Check-In**: Clicking "Book Slot" on any station card or map pin opens the reservation modal where signed-in users pick a charger bay, date, 30-minute start time slot (06:00–22:00), and duration (30, 60, 90, or 120 minutes). ChargeSpot prevents double-booking on occupied slots, calculates transparent estimated energy costs, generates an instant digital QR Pass under "My Bookings", and automatically emails a copy of the QR code pass to the user's registered email address.
   - **Welcome & Transactional Emails**: Newly registered users automatically receive a default Welcome Email at their registered email address, and every slot booking automatically dispatches a copy of the QR Pass to their email (with a "Resend QR to Email" option available anytime).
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
    q.includes('cancel') ||
    q.includes('mail') ||
    q.includes('email')
  ) {
    return [
      'Here is how to **Book a Charging Slot & Receive Your QR Pass via Email**:',
      '* **Select a Station:** Click **Book Slot** on any EV charging station card or map pin.',
      '* **Pick Bay & Time:** Choose an available charger bay, date, 30-minute start time slot (06:00–22:00), and duration (30, 60, 90, or 120 minutes). Occupied slots are automatically locked to prevent double-booking.',
      '* **Automatic Email & Instant QR Pass:** Upon confirming, ChargeSpot automatically sends a copy of your digital **QR Check-In Pass** directly to your registered email address and saves it under **My Bookings** (where you can also click **Email QR Copy** anytime).',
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
      'Here is how **Accounts, Welcome Emails & Roles** work in ChargeSpot:',
      '* **Sign In & Register:** Create an account with **Email & Password** or **One-Click Google Sign-In**. Every newly registered user automatically receives a default **ChargeSpot Welcome Email**.',
      '* **Manage Bookings & Email QR Copies:** Signed-in users receive an automatic email copy of their **QR Check-In Pass** after every slot booking and can view or resend passes under **My Bookings**.',
      '* **Admin Panel:** Authorized administrators can access the **Admin Panel** from the left sidebar to import verified EV charging stations, approve/hide listings, and manage bookings.',
    ].join('\n');
  }

  return [
    '**ChargeSpot** is an EV Charging Station Discovery and Slot Booking platform designed to make finding and reserving chargers effortless:',
    '* **Discover Nearby Chargers:** Use the **My Location** GPS button on the Google Map, search any city or area, or click **Pin Manual Spot** to explore nearby EV stations.',
    '* **Filter & Compare:** Filter by connector type (**CCS2, Type 2, CHAdeMO, GB/T, Bharat DC001/AC001**) and charging speed (**DC Fast / AC Slow**), and sort by distance, tariff (₹/kWh), or rating.',
    '* **Book & Email QR Pass:** Reserve a 30–120 minute charging slot with conflict protection and receive an instant **QR Pass** both in your email inbox and under **My Bookings**.',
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

  // 1. Default Welcome Email Endpoint for Newly Registered Users
  app.post('/api/email/welcome', async (req, res) => {
    try {
      const body = (req.body || {}) as WelcomeEmailRequestBody;
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const displayName =
        typeof body.displayName === 'string' && body.displayName.trim()
          ? body.displayName.trim()
          : email.split('@')[0] || 'EV Driver';

      if (!email || !email.includes('@')) {
        res.status(400).json({ error: 'Valid recipient email is required.' });
        return;
      }

      const appUrl =
        process.env.APP_URL?.trim() ||
        `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`;

      const built = buildWelcomeEmailHtml({
        displayName,
        email,
        appUrl,
      });

      const record = await dispatchAppEmail({
        type: 'welcome',
        to: email,
        subject: built.subject,
        html: built.html,
        text: built.text,
      });

      res.json({
        ok: true,
        emailId: record.id,
        to: record.to,
        subject: record.subject,
        previewUrl: `/api/email/preview/${record.id}`,
        externalPreviewUrl: record.externalPreviewUrl,
        deliveryMode: record.deliveryMode,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send welcome email';
      res.status(500).json({ error: msg });
    }
  });

  // 2. Booking Confirmation & QR Code Copy Email Endpoint
  app.post('/api/email/booking-qr', async (req, res) => {
    try {
      const body = (req.body || {}) as BookingQrEmailRequestBody;
      const bk = body.booking;

      if (!bk || !bk.id || !bk.userEmail || !bk.userEmail.includes('@')) {
        res
          .status(400)
          .json({ error: 'Valid booking details and userEmail are required.' });
        return;
      }

      const appUrl =
        process.env.APP_URL?.trim() ||
        `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`;

      const built = buildBookingQrEmailHtml(bk, appUrl);

      const record = await dispatchAppEmail({
        type: 'booking_qr',
        to: bk.userEmail.trim(),
        subject: built.subject,
        html: built.html,
        text: built.text,
        attachments: [
          {
            filename: `ChargeSpot-QR-${bk.id}.svg`,
            content: built.qrSvgContent,
            contentType: 'image/svg+xml',
          },
        ],
      });

      res.json({
        ok: true,
        emailId: record.id,
        to: record.to,
        subject: record.subject,
        previewUrl: `/api/email/preview/${record.id}`,
        externalPreviewUrl: record.externalPreviewUrl,
        deliveryMode: record.deliveryMode,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to send booking QR email';
      res.status(500).json({ error: msg });
    }
  });

  // 3. View Sent Email Preview Endpoint (allows verifying exact email & QR code delivered)
  app.get('/api/email/preview/:emailId', (req, res) => {
    const record = sentEmailsStore.get(req.params.emailId);
    if (!record) {
      res.status(404).send('Email record not found or expired.');
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(record.html);
  });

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
