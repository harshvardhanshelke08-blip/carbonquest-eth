import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";
import * as path from "path";

// dotenv.config() loads .env from the current working directory by default.
// To ensure environment variables are consistently available whether commands are
// executed from the project root or the contracts/ directory, we load both the
// working directory .env and contracts/.env.
dotenv.config(); // Current working directory (process.cwd())
dotenv.config({ path: path.resolve(__dirname, ".env") }); // <project-root>/contracts/.env
dotenv.config({ path: path.resolve(__dirname, "..", ".env") }); // <project-root>/.env

const SEPOLIA_RPC_URL =
  process.env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
const SEPOLIA_PRIVATE_KEY = process.env.SEPOLIA_PRIVATE_KEY?.trim();
const ETHERSCAN_API_KEY = process.env.ETHERSCAN_API_KEY || "";

// Safely parse private key for Hardhat accounts array without exposing credentials or crashing on empty/dummy values
const getSepoliaAccounts = (): string[] => {
  if (
    !SEPOLIA_PRIVATE_KEY ||
    SEPOLIA_PRIVATE_KEY === "your_testnet_private_key_here" ||
    SEPOLIA_PRIVATE_KEY === "your_testnet_private_key_without_0x"
  ) {
    return [];
  }
  const formattedKey = SEPOLIA_PRIVATE_KEY.startsWith("0x")
    ? SEPOLIA_PRIVATE_KEY
    : `0x${SEPOLIA_PRIVATE_KEY}`;
  // Validate standard 32-byte (64 hex characters) private key format
  if (/^0x[0-9a-fA-F]{64}$/.test(formattedKey)) {
    return [formattedKey];
  }
  return [];
};

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      evmVersion: "cancun",
    },
  },
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    sepolia: {
      url: SEPOLIA_RPC_URL,
      chainId: 11155111,
      accounts: getSepoliaAccounts(),
    },
  },
  etherscan: {
    apiKey: ETHERSCAN_API_KEY,
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};

export default config;
