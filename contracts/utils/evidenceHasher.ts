/**
 * CarbonQuest Evidence Hasher Utility
 * Milestone 7 - Cryptographic Evidence Integrity (Keccak256)
 *
 * IMPORTANT:
 * - This utility hashes the ACTUAL raw binary bytes of evidence files (photos, sensor logs, telemetry).
 * - It strictly avoids hashing file path/URI strings.
 * - Produces EVM-compatible bytes32 hex strings for on-chain anchoring.
 */

import { ethers } from "ethers";
import * as fs from "fs";

/**
 * Computes the keccak256 hash of a raw byte buffer or Uint8Array.
 * @param buffer Raw file binary data.
 * @returns bytes32 hex string formatted as "0x..."
 */
export function hashEvidenceBytes(buffer: Buffer | Uint8Array): string {
  if (!buffer || buffer.length === 0) {
    throw new Error("Cannot compute evidence hash: Buffer is empty or invalid.");
  }
  return ethers.keccak256(buffer);
}

/**
 * Reads an evidence file from disk as raw binary bytes and computes its keccak256 hash.
 * @param filePath Absolute or relative path to the physical evidence file.
 * @returns Promise resolving to bytes32 hex string "0x..."
 */
export async function hashEvidenceFile(filePath: string): Promise<string> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Evidence file does not exist at path: ${filePath}`);
  }

  const fileBuffer = await fs.promises.readFile(filePath);
  return hashEvidenceBytes(fileBuffer);
}

/**
 * Converts a CarbonQuest UUID or alphanumeric activity ID into an EVM bytes32 hash.
 * @param activityId UUID string (e.g. "9238a983-be95-4b56-a8b8-89ebcbbe638f")
 * @returns bytes32 representation
 */
export function hashActivityId(activityId: string): string {
  if (!activityId || activityId.trim().length === 0) {
    throw new Error("Invalid activity ID: string cannot be empty.");
  }
  return ethers.keccak256(ethers.toUtf8Bytes(activityId.trim()));
}

/**
 * Converts an environmental category name into a standard bytes32 hash.
 * @param categoryName e.g. "tree_plantation", "renewable_energy"
 * @returns bytes32 representation
 */
export function hashCategory(categoryName: string): string {
  if (!categoryName || categoryName.trim().length === 0) {
    throw new Error("Invalid category: string cannot be empty.");
  }
  return ethers.keccak256(ethers.toUtf8Bytes(categoryName.trim().toLowerCase()));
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
