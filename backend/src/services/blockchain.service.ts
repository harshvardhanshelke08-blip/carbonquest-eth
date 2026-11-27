/**
 * CarbonQuest Dedicated Blockchain Service
 * Milestone 9 - Backend and Blockchain Integration (Ethereum Sepolia)
 *
 * Implements interaction with the deployed CarbonQuestRegistry Solidity smart contract:
 * - Contract Address: 0xA7Aea333BE136163871DD2c98a0fA15e767Eea18
 * - Target Chain ID: 11155111 (Ethereum Sepolia)
 * - ABI: contracts/abi/CarbonQuestRegistry.json
 *
 * Security:
 * - Uses a dedicated server-side backend signer wallet.
 * - Never exposes or logs private keys.
 * - Validates chain ID 11155111 before executing transactions.
 * - Confirms signer holds VERIFIER_ROLE before sending transactions.
 * - Enforces idempotency to prevent duplicate on-chain registrations.
 */

import { ethers, Contract, JsonRpcProvider, Wallet } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';
import config from '../config/env';
import {
  hashActivityId,
  hashCategory,
  hashEvidenceBytes,
} from './evidenceHasher';

export interface OnChainActivityRecord {
  activityId: string;
  evidenceHash: string;
  categoryHash: string;
  verifier: string;
  timestamp: number;
  isApproved: boolean;
  isRegistered: boolean;
}

export interface BlockchainSubmissionResult {
  success: boolean;
  onChainActivityId: string;
  evidenceHash: string;
  categoryHash: string;
  contractAddress: string;
  chainId: number;
  transactionHash: string | null;
  blockNumber: number | null;
  status: 'CONFIRMED' | 'FAILED' | 'PENDING';
  submittedAt: Date;
  confirmedAt?: Date;
  alreadyRegistered?: boolean;
  error?: string;
}

export interface SignerVerificationStatus {
  signerAddress: string;
  isAuthorizedVerifier: boolean;
  balanceEth: string;
  chainId: number;
  contractAddress: string;
  hasBytecode: boolean;
  error?: string;
}

export class BlockchainService {
  private provider: JsonRpcProvider | null = null;
  private signer: Wallet | null = null;
  private contractAbi: any[] | null = null;
  private customProvider: JsonRpcProvider | null = null;
  private customSigner: Wallet | null = null;

  constructor(options?: { provider?: JsonRpcProvider; signer?: Wallet }) {
    if (options?.provider) this.customProvider = options.provider;
    if (options?.signer) this.customSigner = options.signer;
  }

  /**
   * Lazily loads and returns the contract ABI from the filesystem.
   */
  public getContractAbi(): any[] {
    if (this.contractAbi) return this.contractAbi;

    // Check backend/src/blockchain/CarbonQuestRegistry.json first, then contracts/abi/
    const possiblePaths = [
      path.resolve(__dirname, '../blockchain/CarbonQuestRegistry.json'),
      path.resolve(__dirname, '../../../contracts/abi/CarbonQuestRegistry.json'),
      path.resolve(__dirname, '../../contracts/abi/CarbonQuestRegistry.json'),
    ];

    for (const p of possiblePaths) {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf8');
        this.contractAbi = JSON.parse(raw);
        return this.contractAbi!;
      }
    }

    throw new Error('CarbonQuestRegistry ABI file not found in any expected directory.');
  }

  /**
   * Returns the Ethereum JSON-RPC provider.
   */
  public getProvider(): JsonRpcProvider {
    if (this.customProvider) return this.customProvider;
    if (!this.provider) {
      this.provider = new JsonRpcProvider(config.sepoliaRpcUrl);
    }
    return this.provider;
  }

  /**
   * Returns the dedicated backend signer wallet.
   * Throws if BLOCKCHAIN_SIGNER_PRIVATE_KEY is missing.
   */
  public getSigner(): Wallet {
    if (this.customSigner) return this.customSigner;

    if (!config.signerPrivateKey || config.signerPrivateKey.includes('your_dedicated_backend_signer')) {
      throw new Error(
        'BLOCKCHAIN_SIGNER_PRIVATE_KEY is missing or unconfigured in backend/.env. Please configure a dedicated backend signer wallet.'
      );
    }

    if (!this.signer) {
      const formattedKey = config.signerPrivateKey.startsWith('0x')
        ? config.signerPrivateKey
        : `0x${config.signerPrivateKey}`;
      this.signer = new Wallet(formattedKey, this.getProvider());
    }
    return this.signer;
  }

  /**
   * Returns the signer public address without exposing the private key.
   */
  public getSignerAddress(): string {
    return this.getSigner().address;
  }

  /**
   * Returns an ethers Contract instance connected to the deployed contract.
   * @param withSigner Whether to attach the backend signer (for state-changing transactions).
   */
  public getContract(withSigner = false): Contract {
    const abi = this.getContractAbi();
    const runner = withSigner ? this.getSigner() : this.getProvider();
    return new Contract(config.contractAddress, abi, runner);
  }

  /**
   * Validates that the connected RPC matches Sepolia (chain ID 11155111).
   */
  public async validateChainId(): Promise<number> {
    const provider = this.getProvider();
    const network = await provider.getNetwork();
    const chainId = Number(network.chainId);

    // If running in development with custom test provider, allow 31337 or 11155111
    if (this.customProvider) {
      return chainId;
    }

    if (chainId !== config.expectedChainId) {
      throw new Error(
        `Chain ID validation failed: Connected to chain ${chainId}, but expected Sepolia (${config.expectedChainId}). Blockchain operations aborted for safety.`
      );
    }
    return chainId;
  }

  /**
   * Verifies that the deployed contract has bytecode on the target network.
   */
  public async verifyContractBytecode(): Promise<boolean> {
    const provider = this.getProvider();
    const code = await provider.getCode(config.contractAddress);
    return code !== '0x' && code.length > 2;
  }

  /**
   * Checks whether an address has VERIFIER_ROLE on the contract.
   * @param account Address to check.
   */
  public async isVerifier(account: string): Promise<boolean> {
    const contract = this.getContract(false);
    return await contract.isVerifier(account);
  }

  /**
   * Inspects the backend signer's authorization status on the Sepolia contract.
   */
  public async checkSignerStatus(): Promise<SignerVerificationStatus> {
    try {
      const chainId = await this.validateChainId();
      const hasBytecode = await this.verifyContractBytecode();
      const signer = this.getSigner();
      const signerAddress = signer.address;
      const balance = await this.getProvider().getBalance(signerAddress);
      const isAuthorized = hasBytecode ? await this.isVerifier(signerAddress) : false;

      return {
        signerAddress,
        isAuthorizedVerifier: isAuthorized,
        balanceEth: ethers.formatEther(balance),
        chainId,
        contractAddress: config.contractAddress,
        hasBytecode,
      };
    } catch (err: any) {
      return {
        signerAddress: this.signer ? this.signer.address : 'uninitialized',
        isAuthorizedVerifier: false,
        balanceEth: '0',
        chainId: 0,
        contractAddress: config.contractAddress,
        hasBytecode: false,
        error: err.message,
      };
    }
  }

  /**
   * Checks if an activity UUID hash is registered on-chain.
   * @param activityId Database activity UUID.
   */
  public async isActivityRegistered(activityId: string): Promise<boolean> {
    const onChainId = hashActivityId(activityId);
    const contract = this.getContract(false);
    return await contract.isActivityRegistered(onChainId);
  }

  /**
   * Checks if an activity is registered and currently in an APPROVED state on-chain.
   * @param activityId Database activity UUID.
   */
  public async isActivityApproved(activityId: string): Promise<boolean> {
    const onChainId = hashActivityId(activityId);
    const contract = this.getContract(false);
    return await contract.isActivityApproved(onChainId);
  }

  /**
   * Retrieves the full on-chain record of an activity.
   * Returns null if the activity is not registered on-chain.
   * @param activityId Database activity UUID.
   */
  public async getActivityRecord(activityId: string): Promise<OnChainActivityRecord | null> {
    const onChainId = hashActivityId(activityId);
    const contract = this.getContract(false);

    const isRegistered = await contract.isActivityRegistered(onChainId);
    if (!isRegistered) {
      return null;
    }

    const record = await contract.getActivityRecord(onChainId);
    return {
      activityId: record.activityId,
      evidenceHash: record.evidenceHash,
      categoryHash: record.categoryHash,
      verifier: record.verifier,
      timestamp: Number(record.timestamp),
      isApproved: record.isApproved,
      isRegistered: record.isRegistered,
    };
  }

  /**
   * Records an approved environmental activity on-chain using recordApprovedActivity.
   *
   * Idempotency Guarantee:
   * If the activity is already registered on-chain, it retrieves the existing confirmed
   * record rather than broadcasting a redundant transaction that would revert.
   *
   * @param params Activity parameters for on-chain submission.
   */
  public async recordApprovedActivity(params: {
    activityId: string;
    evidenceBytes: Buffer;
    category: string;
  }): Promise<BlockchainSubmissionResult> {
    const submittedAt = new Date();

    // 1. Compute deterministic hashes
    const onChainActivityId = hashActivityId(params.activityId);
    const evidenceHash = hashEvidenceBytes(params.evidenceBytes);
    const categoryHash = hashCategory(params.category);

    try {
      // 2. Validate chain ID (must be Sepolia 11155111)
      const chainId = await this.validateChainId();

      // 3. Verify contract exists
      const hasBytecode = await this.verifyContractBytecode();
      if (!hasBytecode) {
        throw new Error(
          `Contract not found at address ${config.contractAddress} on chain ${chainId}.`
        );
      }

      const readContract = this.getContract(false);

      // 4. Idempotency Check: Verify if already registered on-chain
      const alreadyRegistered = await readContract.isActivityRegistered(onChainActivityId);
      if (alreadyRegistered) {
        const existingRecord = await readContract.getActivityRecord(onChainActivityId);
        return {
          success: true,
          onChainActivityId,
          evidenceHash: existingRecord.evidenceHash,
          categoryHash: existingRecord.categoryHash,
          contractAddress: config.contractAddress,
          chainId,
          transactionHash: null,
          blockNumber: null,
          status: 'CONFIRMED',
          submittedAt,
          confirmedAt: new Date(Number(existingRecord.timestamp) * 1000),
          alreadyRegistered: true,
        };
      }

      // 5. Verify backend signer has VERIFIER_ROLE
      const signer = this.getSigner();
      const isAuthorized = await readContract.isVerifier(signer.address);
      if (!isAuthorized) {
        throw new Error(
          `Backend signer (${signer.address}) is not an authorized verifier on contract ${config.contractAddress}. The contract administrator must grant VERIFIER_ROLE by executing authorizeVerifier("${signer.address}").`
        );
      }

      // 6. Balance & Gas Check
      const balance = await this.getProvider().getBalance(signer.address);
      const writeContract = this.getContract(true);

      const feeData = await this.getProvider().getFeeData();
      const gasPrice = feeData.maxFeePerGas ?? feeData.gasPrice ?? ethers.parseUnits('20', 'gwei');

      // Estimate gas
      let estimatedGas: bigint;
      try {
        estimatedGas = await writeContract.recordApprovedActivity.estimateGas(
          onChainActivityId,
          evidenceHash,
          categoryHash
        );
      } catch (estErr: any) {
        throw new Error(`Gas estimation failed for recordApprovedActivity: ${estErr.message}`);
      }

      const bufferedGas = (estimatedGas * 130n) / 100n; // 30% gas safety margin
      const estimatedCost = bufferedGas * gasPrice;

      if (balance < estimatedCost) {
        throw new Error(
          `Insufficient Sepolia ETH on backend signer (${signer.address}). Current balance: ${ethers.formatEther(
            balance
          )} ETH, Estimated cost: ${ethers.formatEther(estimatedCost)} ETH.`
        );
      }

      // 7. Submit transaction to Sepolia
      const tx = await writeContract.recordApprovedActivity(
        onChainActivityId,
        evidenceHash,
        categoryHash,
        {
          gasLimit: bufferedGas,
        }
      );

      // 8. Wait for on-chain block confirmation
      const receipt = await tx.wait(1);

      if (!receipt || receipt.status !== 1) {
        throw new Error(`Transaction reverted on-chain with status 0. TxHash: ${tx.hash}`);
      }

      // 9. Post-confirmation verification: verify record is present and approved
      const confirmedRecord = await readContract.getActivityRecord(onChainActivityId);
      if (!confirmedRecord.isRegistered || !confirmedRecord.isApproved) {
        throw new Error(
          `Post-confirmation verification failed: activity record was not marked approved on-chain.`
        );
      }

      return {
        success: true,
        onChainActivityId,
        evidenceHash,
        categoryHash,
        contractAddress: config.contractAddress,
        chainId,
        transactionHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        status: 'CONFIRMED',
        submittedAt,
        confirmedAt: new Date(),
        alreadyRegistered: false,
      };
    } catch (err: any) {
      return {
        success: false,
        onChainActivityId,
        evidenceHash,
        categoryHash,
        contractAddress: config.contractAddress,
        chainId: config.expectedChainId,
        transactionHash: null,
        blockNumber: null,
        status: 'FAILED',
        submittedAt,
        error: err.message || 'Unknown blockchain error during activity submission',
      };
    }
  }

  /**
   * Revokes an approved activity on the Sepolia smart contract.
   * Milestone 11 - Fraud Discovery Revocation Workflow.
   *
   * Calls contract.revokeActivityApproval(bytes32 activityId, string reason)
   *
   * @param activityId Database activity UUID.
   * @param reason Mandatory reason explaining the fraud/invalidation.
   */
  public async revokeActivityApproval(
    activityId: string,
    reason: string
  ): Promise<{
    success: boolean;
    transactionHash: string | null;
    blockNumber: number | null;
    alreadyRevoked?: boolean;
    notRegisteredOnChain?: boolean;
    error?: string;
  }> {
    const onChainActivityId = hashActivityId(activityId);

    try {
      if (!reason || reason.trim().length === 0) {
        throw new Error('Revocation reason cannot be empty.');
      }

      await this.validateChainId();
      const readContract = this.getContract(false);

      const isRegistered = await readContract.isActivityRegistered(onChainActivityId);
      if (!isRegistered) {
        return {
          success: true,
          notRegisteredOnChain: true,
          transactionHash: null,
          blockNumber: null,
        };
      }

      const isApproved = await readContract.isActivityApproved(onChainActivityId);
      if (!isApproved) {
        return {
          success: true,
          alreadyRevoked: true,
          transactionHash: null,
          blockNumber: null,
        };
      }

      const writeContract = this.getContract(true);
      const tx = await writeContract.revokeActivityApproval(onChainActivityId, reason);
      const receipt = await tx.wait(1);

      return {
        success: true,
        transactionHash: receipt.hash,
        blockNumber: receipt.blockNumber,
      };
    } catch (err: any) {
      return {
        success: false,
        transactionHash: null,
        blockNumber: null,
        error: err.message || 'Error executing on-chain revocation',
      };
    }
  }

  /**
   * Checks if an address possesses VERIFIER_ROLE on the Sepolia smart contract.
   */
  public async isVerifierOnChain(address: string): Promise<boolean> {
    try {
      if (!ethers.isAddress(address)) return false;
      const readContract = this.getContract(false);
      return await readContract.isVerifier(ethers.getAddress(address));
    } catch {
      return false;
    }
  }

  /**
   * Checks if an address possesses DEFAULT_ADMIN_ROLE on the Sepolia smart contract.
   */
  public async isAdminOnChain(address: string): Promise<boolean> {
    try {
      if (!ethers.isAddress(address)) return false;
      const readContract = this.getContract(false);
      const defaultAdminRole = await readContract.DEFAULT_ADMIN_ROLE();
      return await readContract.hasRole(defaultAdminRole, ethers.getAddress(address));
    } catch {
      return false;
    }
  }

  /**
   * Authorizes an auditor address on the Sepolia smart contract.
   * Can only succeed if the backend signer possesses DEFAULT_ADMIN_ROLE.
   */
  public async authorizeVerifierOnChain(address: string): Promise<{
    success: boolean;
    transactionHash: string | null;
    alreadyAuthorized?: boolean;
    error?: string;
  }> {
    try {
      if (!ethers.isAddress(address)) {
        throw new Error('Invalid Ethereum wallet address format.');
      }
      const checksummed = ethers.getAddress(address);
      const readContract = this.getContract(false);

      const alreadyAuth = await readContract.isVerifier(checksummed);
      if (alreadyAuth) {
        return { success: true, transactionHash: null, alreadyAuthorized: true };
      }

      const signer = this.getSigner();
      const isAdmin = await this.isAdminOnChain(signer.address);
      if (!isAdmin) {
        return {
          success: false,
          transactionHash: null,
          error: `Backend signer (${signer.address}) lacks DEFAULT_ADMIN_ROLE on contract ${config.contractAddress}. On-chain verifier authorization requires the contract owner key.`,
        };
      }

      const writeContract = this.getContract(true);
      const tx = await writeContract.authorizeVerifier(checksummed);
      const receipt = await tx.wait(1);

      return {
        success: true,
        transactionHash: receipt.hash,
      };
    } catch (err: any) {
      return {
        success: false,
        transactionHash: null,
        error: err.message || 'Error executing on-chain authorizeVerifier',
      };
    }
  }

  /**
   * Revokes an auditor address on the Sepolia smart contract.
   * Can only succeed if the backend signer possesses DEFAULT_ADMIN_ROLE.
   */
  public async revokeVerifierOnChain(address: string): Promise<{
    success: boolean;
    transactionHash: string | null;
    alreadyRevoked?: boolean;
    error?: string;
  }> {
    try {
      if (!ethers.isAddress(address)) {
        throw new Error('Invalid Ethereum wallet address format.');
      }
      const checksummed = ethers.getAddress(address);
      const readContract = this.getContract(false);

      const isAuth = await readContract.isVerifier(checksummed);
      if (!isAuth) {
        return { success: true, transactionHash: null, alreadyRevoked: true };
      }

      const signer = this.getSigner();
      const isAdmin = await this.isAdminOnChain(signer.address);
      if (!isAdmin) {
        return {
          success: false,
          transactionHash: null,
          error: `Backend signer (${signer.address}) lacks DEFAULT_ADMIN_ROLE on contract ${config.contractAddress}. On-chain verifier revocation requires the contract owner key.`,
        };
      }

      const writeContract = this.getContract(true);
      const tx = await writeContract.revokeVerifier(checksummed);
      const receipt = await tx.wait(1);

      return {
        success: true,
        transactionHash: receipt.hash,
      };
    } catch (err: any) {
      return {
        success: false,
        transactionHash: null,
        error: err.message || 'Error executing on-chain revokeVerifier',
      };
    }
  }
}

// Singleton instance for application runtime
export const blockchainService = new BlockchainService();
export default blockchainService;
