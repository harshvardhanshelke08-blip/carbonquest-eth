/**
 * CarbonQuest Evidence Hasher & Deterministic Identifier Utility
 * Milestone 9 - Backend and Blockchain Integration (Ethereum Sepolia)
 *
 * Cryptographic Principles:
 * 1. Hashes actual raw binary bytes using Keccak-256 (EVM standard).
 * 2. Strictly rejects hashing URI strings (e.g. "file://...", "http://...").
 * 3. Never produces or accepts arbitrary text as evidence hashes.
 * 4. Ensures identical binary evidence yields the identical on-chain bytes32 hash.
 * 5. Deterministically hashes Activity UUIDs and Categories without leaking PII.
 */

import { ethers } from 'ethers';
import * as fs from 'fs';

/**
 * Computes the EVM keccak256 hash of raw binary file bytes.
 * @param buffer Raw binary file buffer.
 * @returns bytes32 hex string formatted as "0x..."
 */
export function hashEvidenceBytes(buffer: Buffer | Uint8Array): string {
  if (!buffer || buffer.length === 0) {
    throw new Error('Cannot compute evidence hash: Evidence buffer is empty or invalid.');
  }
  return ethers.keccak256(buffer);
}

/**
 * Reads an evidence file from a local server filesystem path and computes its keccak256 hash.
 * @param filePath Path to local server evidence file.
 * @returns bytes32 hex string formatted as "0x..."
 */
export async function hashEvidenceFile(filePath: string): Promise<string> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Evidence file does not exist on server filesystem: ${filePath}`);
  }
  const buffer = await fs.promises.readFile(filePath);
  return hashEvidenceBytes(buffer);
}

/**
 * Deterministically computes an EVM bytes32 hash for an activity UUID.
 * Format: keccak256(utf8Bytes(activityId.trim()))
 * @param activityId Activity UUID string (e.g. "9238a983-be95-4b56-a8b8-89ebcbbe638f")
 * @returns bytes32 hex string formatted as "0x..."
 */
export function hashActivityId(activityId: string): string {
  if (!activityId || activityId.trim().length === 0) {
    throw new Error('Invalid activity ID: string cannot be empty.');
  }
  return ethers.keccak256(ethers.toUtf8Bytes(activityId.trim()));
}

/**
 * Deterministically computes an EVM bytes32 hash for an activity category.
 * Format: keccak256(utf8Bytes(category.trim().toLowerCase()))
 * @param category Environmental category (e.g. "tree_plantation", "waste_recycling")
 * @returns bytes32 hex string formatted as "0x..."
 */
export function hashCategory(category: string): string {
  if (!category || category.trim().length === 0) {
    throw new Error('Invalid activity category: string cannot be empty.');
  }
  return ethers.keccak256(ethers.toUtf8Bytes(category.trim().toLowerCase()));
}

/**
 * Verifies whether candidate evidence file bytes match an on-chain evidence hash.
 * @param candidateBuffer Candidate file binary buffer.
 * @param onChainHash Expected bytes32 hash stored on Ethereum.
 * @returns true if candidate bytes match the cryptographic hash exactly.
 */
export function verifyEvidenceIntegrity(
  candidateBuffer: Buffer | Uint8Array,
  onChainHash: string
): boolean {
  try {
    const computed = hashEvidenceBytes(candidateBuffer);
    return computed.toLowerCase() === onChainHash.toLowerCase();
  } catch {
    return false;
  }
}

/**
 * Safely extracts raw binary bytes from supported evidence formats:
 * - Direct Buffer
 * - Data URI (data:image/...;base64,...)
 * - Pure Base64 string
 * - Remote accessible HTTP/HTTPS URL
 * - Local server file path
 *
 * If the evidence cannot be resolved to raw binary bytes (e.g. a client-side "file://" URI),
 * throws a descriptive error so fake hashes are never submitted.
 */
export async function extractRawEvidenceBytes(evidenceSource: string | Buffer): Promise<Buffer> {
  if (Buffer.isBuffer(evidenceSource)) {
    if (evidenceSource.length === 0) {
      throw new Error('Evidence buffer has zero bytes.');
    }
    return evidenceSource;
  }

  if (typeof evidenceSource !== 'string' || evidenceSource.trim().length === 0) {
    throw new Error('Evidence source is empty or invalid.');
  }

  const trimmed = evidenceSource.trim();

  // 1. Data URI format (e.g. data:image/jpeg;base64,/9j/4AAQ...)
  if (trimmed.startsWith('data:')) {
    const base64Index = trimmed.indexOf(';base64,');
    if (base64Index !== -1) {
      const base64Data = trimmed.slice(base64Index + 8);
      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length === 0) {
        throw new Error('Decoded base64 data URI produced zero bytes.');
      }
      return buffer;
    }
    throw new Error('Data URI is not base64 encoded.');
  }

  // 2. Reject client-side device URIs that cannot be accessed on the server
  if (
    trimmed.startsWith('file:') ||
    trimmed.startsWith('content:') ||
    trimmed.startsWith('ph:') ||
    trimmed.startsWith('assets-library:')
  ) {
    throw new Error(
      `Cannot access raw evidence bytes: Mobile client URI '${trimmed}' is stored on the user's mobile device and is not accessible by the backend server. Evidence must first be uploaded as binary data, base64 data URI, or hosted at an accessible storage URL.`
    );
  }

  // 3. Remote accessible URL (http:// or https://)
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout
    try {
      const response = await fetch(trimmed, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Failed to download remote evidence file: HTTP ${response.status} ${response.statusText}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.length === 0) {
        throw new Error('Downloaded remote evidence file is empty (zero bytes).');
      }
      return buffer;
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error(`Timeout downloading remote evidence file from ${trimmed}`);
      }
      throw new Error(`Error accessing remote evidence file: ${err.message}`);
    } finally {
      clearTimeout(timeout);
    }
  }

  // 4. Local server filesystem path
  if (fs.existsSync(trimmed)) {
    const buffer = await fs.promises.readFile(trimmed);
    if (buffer.length === 0) {
      throw new Error(`Server evidence file at '${trimmed}' is empty.`);
    }
    return buffer;
  }

  // 5. Try pure base64 string if it looks like base64
  if (/^[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length > 50) {
    const buffer = Buffer.from(trimmed, 'base64');
    if (buffer.length > 0) {
      return buffer;
    }
  }

  throw new Error(
    `Cannot access raw evidence bytes from source. Evidence must be uploaded as binary data, base64 data URI, or hosted at an accessible URL.`
  );
}
