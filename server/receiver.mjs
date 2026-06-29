#!/usr/bin/env node
/**
 * Минимальный HTTP-приёмник аналитики и обратной связи.
 * Два эндпоинта, append-only NDJSON, без зависимостей кроме Node stdlib.
 *
 * Запуск:
 *   node server/receiver.mjs [PORT]
 * По умолчанию PORT=4001.
 *
 * Nginx proxy (пример конфига на VM):
 *   location /e        { proxy_pass http://127.0.0.1:4001/e; }
 *   location /feedback { proxy_pass http://127.0.0.1:4001/feedback; }
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_ANALYTICS_EVENT_BYTES, validateAnalyticsEventPayload } from './analyticsValidation.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');

const PORT = parseInt(process.env.PORT ?? process.argv[2] ?? '4001', 10);
const MAX_BODY_BYTES = MAX_ANALYTICS_EVENT_BYTES; // 4 КБ

// Допустимые Content-Type от клиента: sendBeacon → application/json, fetch → application/json
// sendBeacon c text/plain — тоже принимаем (для совместимости с разными браузерами)
const ACCEPTED_CONTENT_TYPES = ['application/json', 'text/plain'];

fs.mkdirSync(DATA_DIR, { recursive: true });
const EVENTS_FILE = path.join(DATA_DIR, 'events.ndjson');
const FEEDBACK_FILE = path.join(DATA_DIR, 'feedback.ndjson');

function getClientIp(req) {
  // Берём первый IP из X-Forwarded-For или remoteAddress; хэшируем для дедупа
  const forwarded = req.headers['x-forwarded-for'];
  const raw = (forwarded ? forwarded.split(',')[0] : req.socket.remoteAddress) ?? 'unknown';
  // Простой хэш (не криптографический) — для дедупа анонимных сессий, не трекинга
  let h = 0;
  for (let i = 0; i < raw.length; i++) { h = (Math.imul(31, h) + raw.charCodeAt(i)) | 0; }
  return (h >>> 0).toString(16);
}

function isAcceptedContentType(req) {
  const ct = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  return ACCEPTED_CONTENT_TYPES.some(a => ct.startsWith(a));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error('body too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseBody(raw) {
  try {
    const obj = JSON.parse(raw);
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
      return null;
    }
    return obj;
  } catch {
    return null;
  }
}

function appendLine(file, record) {
  fs.appendFileSync(file, JSON.stringify(record) + '\n');
}

function sendEmpty(res, status) {
  res.writeHead(status);
  res.end();
}

const server = http.createServer(async (req, res) => {
  // CORS — принимаем только с нашего prod-origin; для локальной проверки разрешаем localhost
  const origin = req.headers['origin'] ?? '';
  const allowedOrigins = ['http://51.250.89.126', 'http://localhost:5173', 'http://127.0.0.1:5173'];
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { sendEmpty(res, 204); return; }

  if (req.method !== 'POST') { sendEmpty(res, 405); return; }

  const isEvent = req.url === '/e';
  const isFeedback = req.url === '/feedback';
  if (!isEvent && !isFeedback) { sendEmpty(res, 404); return; }

  if (!isAcceptedContentType(req)) { sendEmpty(res, 415); return; }

  let raw;
  try {
    raw = await readBody(req);
  } catch {
    sendEmpty(res, 413);
    return;
  }

  const payload = parseBody(raw);
  if (!payload) {
    sendEmpty(res, 400);
    return;
  }

  if (isEvent && !validateAnalyticsEventPayload(payload, raw)) {
    sendEmpty(res, 400);
    return;
  }

  const record = {
    ...payload,
    receivedAt: new Date().toISOString(),
    ipHash: getClientIp(req),
  };

  try {
    appendLine(isEvent ? EVENTS_FILE : FEEDBACK_FILE, record);
  } catch (err) {
    console.error('[receiver] append error:', err);
    sendEmpty(res, 500);
    return;
  }

  sendEmpty(res, 204);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[receiver] listening on 127.0.0.1:${PORT}`);
  console.log(`[receiver] events  → ${EVENTS_FILE}`);
  console.log(`[receiver] feedback → ${FEEDBACK_FILE}`);
});
