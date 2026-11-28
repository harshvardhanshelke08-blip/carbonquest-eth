/**
 * Environment Configuration
 * Milestone 9 - Blockchain Integration (Ethereum Sepolia)
 */

import dotenv from 'dotenv';
import path from 'path';

// Load backend/.env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  port: parseInt(process.env.PORT || '5001', 10),
  host: process.env.HOST || '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  jwtSecret: process.env.JWT_SECRET || 'carbonquest_jwt_secret_dev_key_2026_secured',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  // Blockchain Configuration (Milestone 9)
  sepoliaRpcUrl: process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com',
  contractAddress: (process.env.CARBONQUEST_CONTRACT_ADDRESS || '0xA7Aea333BE136163871DD2c98a0fA15e767Eea18').trim(),
  signerPrivateKey: process.env.BLOCKCHAIN_SIGNER_PRIVATE_KEY?.trim() || '',
  expectedChainId: 11155111, // Ethereum Sepolia

  // Cloudinary Image Storage
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
};

export default config;
