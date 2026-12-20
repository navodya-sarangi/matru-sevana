import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Redis } from '@upstash/redis';

// Uses Upstash Redis when its env vars exist (deployed demo), otherwise a local JSON file.
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;
const FILE = path.join(process.cwd(), 'data', 'db.json');
const empty = () => ({ users: [], sessions: [], profiles: {}, appts: [], records: [], msgs: [] });

export async function load() {
  if (redis) return { ...empty(), ...((await redis.get('db')) || {}) };
  try { return { ...empty(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; }
  catch { return empty(); }
}
export async function save(d) {
  if (redis) { await redis.set('db', d); return; }
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}
export const uid = () => crypto.randomUUID();
