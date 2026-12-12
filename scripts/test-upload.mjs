/**
 * Standalone upload-only test script for the AssemblyAI SDK.
 *
 * Calls `client.files.upload()` ONLY — does NOT create a transcript job
 * and does NOT call OpenRouter, so it uses ZERO AssemblyAI/OpenRouter credits.
 *
 * Usage:
 *   node scripts/test-upload.mjs path/to/audio.mp3
 *   node scripts/test-upload.mjs "C:\path\with spaces\recording.wav"
 *
 * Or set DEFAULT_FILE_PATH below and run:
 *   node scripts/test-upload.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { AssemblyAI } from "assemblyai";

const DEFAULT_FILE_PATH = "C:/Users/yashg/Downloads/chess.wav"; // Optional: paste a file path here if you don't want to pass it as a CLI arg

function loadEnvKey(key) {
  if (process.env[key]) return process.env[key];

  for (const envFile of [".env.local", ".env"]) {
    const fullPath = path.resolve(process.cwd(), envFile);
    if (!fs.existsSync(fullPath)) continue;

    const lines = fs.readFileSync(fullPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const k = trimmed.slice(0, eqIdx).trim();
      let v = trimmed.slice(eqIdx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (k === key && v) return v;
    }
  }
  return undefined;
}

async function main() {
  const filePath = process.argv[2] || DEFAULT_FILE_PATH;
  if (!filePath) {
    console.error("Usage: node scripts/test-upload.mjs <path-to-audio-file>");
    process.exit(1);
  }

  const resolvedPath = path.resolve(filePath);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`File not found: ${resolvedPath}`);
    process.exit(1);
  }

  const apiKey = loadEnvKey("ASSEMBLYAI_API_KEY");
  if (!apiKey) {
    console.error("Missing ASSEMBLYAI_API_KEY in environment, .env.local, or .env");
    process.exit(1);
  }

  const buffer = fs.readFileSync(resolvedPath);
  const sizeKb = (buffer.length / 1024).toFixed(1);
  const ext = path.extname(resolvedPath) || "(none)";

  console.log("── AssemblyAI SDK Upload Test (0 credits used) ──");
  console.log(`File : ${resolvedPath}`);
  console.log(`Ext  : ${ext}`);
  console.log(`Size : ${sizeKb} KB (${buffer.length} bytes)`);
  console.log("Uploading via client.files.upload(buffer)…");

  const client = new AssemblyAI({ apiKey });
  const start = Date.now();

  try {
    const uploadUrl = await client.files.upload(buffer);
    const elapsedSec = ((Date.now() - start) / 1000).toFixed(2);
    console.log(`\n✅ Upload succeeded in ${elapsedSec}s`);
    console.log(`upload_url: ${uploadUrl}`);
  } catch (err) {
    const elapsedSec = ((Date.now() - start) / 1000).toFixed(2);
    console.error(`\n❌ Upload failed after ${elapsedSec}s`);
    console.error(err);
    process.exit(1);
  }
}

main();
