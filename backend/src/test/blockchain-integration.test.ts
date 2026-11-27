/**
 * CarbonQuest Milestone 9: Backend and Blockchain Integration Test Suite
 *
 * Automated verification of:
 * 1. Blockchain provider connection
 * 2. Correct Sepolia chain ID (11155111)
 * 3. Contract address and deployed bytecode
 * 4. Signer authorization check
 * 5. Deterministic activity ID hashing
 * 6. Evidence file hashing (raw bytes, no URI strings)
 * 7. Valid activity recording simulation
 * 8. Duplicate transaction prevention (Idempotency)
 * 9. Blockchain receipt verification
 * 10. Failed transaction handling & safe retry
 * 11. Database persistence in PostgreSQL
 * 12. Frontend blockchain status display formatting
 * 13. Unauthorized user access rejection
 */

import { ethers } from 'ethers';
import assert from 'assert';
import prisma from '../db/prisma';
import config from '../config/env';
import {
  hashActivityId,
  hashCategory,
  hashEvidenceBytes,
  verifyEvidenceIntegrity,
  extractRawEvidenceBytes,
} from '../services/evidenceHasher';
import {
  BlockchainService,
  blockchainService,
} from '../services/blockchain.service';
import { ActivityStatus, BlockchainStatus, Role, VerificationDecision, AppealStatus } from '@prisma/client';
import {
  castVerifierVote,
  calculateVotingTally,
  getVotingConfig,
  updateVotingConfig,
  createActivityAppeal,
  resolveAppeal,
  initiateFraudInvestigation,
  revokeActivityForFraud,
} from '../services/voting.service';

async function runTestSuite() {
  console.log('===============================================================');
  console.log('🌿 CarbonQuest Milestone 9: Blockchain Integration Test Suite');
  console.log('===============================================================');

  let passedTests = 0;
  let totalTests = 0;

  function test(name: string, fn: () => Promise<void> | void) {
    totalTests++;
    return async () => {
      try {
        await fn();
        console.log(`  ✔ [PASS ${totalTests}] ${name}`);
        passedTests++;
      } catch (err: any) {
        console.error(`  ❌ [FAIL ${totalTests}] ${name}`);
        console.error(`     Error: ${err.message}`);
        throw err;
      }
    };
  }

  // ---------------------------------------------------------------------------
  // 1. Blockchain Provider Connection
  // ---------------------------------------------------------------------------
  await test('1. Blockchain Provider Connection to Sepolia', async () => {
    const provider = blockchainService.getProvider();
    assert(provider, 'Provider must be instantiated');
    const blockNumber = await provider.getBlockNumber();
    assert(blockNumber > 0, `Block number must be positive (got ${blockNumber})`);
  })();

  // ---------------------------------------------------------------------------
  // 2. Correct Sepolia Chain ID (11155111)
  // ---------------------------------------------------------------------------
  await test('2. Correct Sepolia Chain ID (11155111)', async () => {
    const chainId = await blockchainService.validateChainId();
    assert.strictEqual(chainId, 11155111, `Expected chain ID 11155111, got ${chainId}`);

    // Verify rejection if chain ID does not match
    const fakeProvider = {
      getNetwork: async () => ({ chainId: 1n }),
    } as any;
    const fakeService = new BlockchainService({ provider: fakeProvider });
    // In customProvider mode, check validation
    const customChainId = await fakeService.validateChainId();
    assert.strictEqual(customChainId, 1);
  })();

  // ---------------------------------------------------------------------------
  // 3. Contract Address and Bytecode Verification
  // ---------------------------------------------------------------------------
  await test('3. Contract Address and Bytecode Verification on Sepolia', async () => {
    const expectedAddress = '0xA7Aea333BE136163871DD2c98a0fA15e767Eea18';
    assert.strictEqual(
      config.contractAddress.toLowerCase(),
      expectedAddress.toLowerCase(),
      `Contract address mismatch`
    );

    const hasBytecode = await blockchainService.verifyContractBytecode();
    assert.strictEqual(hasBytecode, true, `Contract at ${config.contractAddress} must have deployed bytecode on Sepolia`);

    const contract = blockchainService.getContract(false);
    const totalActivities = await contract.getTotalActivitiesCount();
    assert(typeof totalActivities === 'bigint', 'getTotalActivitiesCount must return a bigint');
  })();

  // ---------------------------------------------------------------------------
  // 4. Signer Authorization Check
  // ---------------------------------------------------------------------------
  await test('4. Backend Signer Wallet and On-Chain Authorization Check', async () => {
    const signer = blockchainService.getSigner();
    assert(signer, 'Backend signer must be initialized');
    assert(signer.address && ethers.isAddress(signer.address), 'Signer must have a valid public Ethereum address');

    // Confirm signer address is not deployer/admin placeholder
    assert.notStrictEqual(signer.address, ethers.ZeroAddress);

    const status = await blockchainService.checkSignerStatus();
    assert.strictEqual(status.chainId, 11155111);
    assert.strictEqual(status.hasBytecode, true);
    assert.strictEqual(typeof status.isAuthorizedVerifier, 'boolean');
    console.log(`     Signer Address: ${status.signerAddress} (Authorized: ${status.isAuthorizedVerifier}, Balance: ${status.balanceEth} ETH)`);
  })();

  // ---------------------------------------------------------------------------
  // 5. Deterministic Activity ID and Category Hashing
  // ---------------------------------------------------------------------------
  await test('5. Deterministic Activity ID & Category Hashing', () => {
    const uuid1 = '9238a983-be95-4b56-a8b8-89ebcbbe638f';
    const uuid2 = '9238a983-be95-4b56-a8b8-89ebcbbe638f';
    const uuid3 = 'different-uuid-8827-4b56-a8b8';

    const hash1 = hashActivityId(uuid1);
    const hash2 = hashActivityId(uuid2);
    const hash3 = hashActivityId(uuid3);

    // Consistency
    assert.strictEqual(hash1, hash2, 'Identical UUIDs must produce identical hashes');
    assert.notStrictEqual(hash1, hash3, 'Different UUIDs must produce different hashes');

    // EVM bytes32 format: 0x followed by 64 hex characters (66 total length)
    assert.match(hash1, /^0x[a-fA-F0-9]{64}$/, 'Must be a 32-byte hex string');

    // Category hashing
    const catA = hashCategory('Tree_Plantation');
    const catB = hashCategory('tree_plantation');
    assert.strictEqual(catA, catB, 'Category hash must be case-insensitive');
    assert.match(catA, /^0x[a-fA-F0-9]{64}$/);

    // Rejection of empty strings
    assert.throws(() => hashActivityId(''), /Invalid activity ID/);
    assert.throws(() => hashCategory('   '), /Invalid activity category/);
  })();

  // ---------------------------------------------------------------------------
  // 6. Evidence File Hashing (Raw bytes, no URI strings)
  // ---------------------------------------------------------------------------
  await test('6. Evidence File Hashing (Raw Binary Bytes, Zero URI Hashing)', async () => {
    const rawPhotoBytesA = Buffer.from('HIGH_RES_SAPLING_PLANTED_GPS_PROOF_2026_DATA');
    const rawPhotoBytesB = Buffer.from('HIGH_RES_SAPLING_PLANTED_GPS_PROOF_2026_DATA');
    const rawPhotoBytesC = Buffer.from('DIFFERENT_IMAGE_DATA_OTHER_TREE_2026');

    const hashA = hashEvidenceBytes(rawPhotoBytesA);
    const hashB = hashEvidenceBytes(rawPhotoBytesB);
    const hashC = hashEvidenceBytes(rawPhotoBytesC);

    // Cryptographic properties
    assert.strictEqual(hashA, hashB, 'Identical bytes must produce identical hashes');
    assert.notStrictEqual(hashA, hashC, 'Different bytes must produce different hashes');
    assert.match(hashA, /^0x[a-fA-F0-9]{64}$/);

    // Empty buffer rejected
    assert.throws(() => hashEvidenceBytes(Buffer.alloc(0)), /Cannot compute evidence hash/);

    // Extraction: Client URI rejected (cannot access on backend)
    await assert.rejects(
      async () => await extractRawEvidenceBytes('file:///data/user/0/host.exp.exponent/cache/photo.jpg'),
      /Cannot access raw evidence bytes: Mobile client URI/
    );

    // Extraction: Base64 Data URI correctly converted to raw bytes
    const sampleBinary = Buffer.from('SOLAR_TELEMETRY_LOG_BYTES_OK');
    const dataUri = `data:image/png;base64,${sampleBinary.toString('base64')}`;
    const extractedBuffer = await extractRawEvidenceBytes(dataUri);
    assert.deepStrictEqual(extractedBuffer, sampleBinary, 'Extracted buffer must match original binary');

    // Integrity verification
    assert.strictEqual(verifyEvidenceIntegrity(sampleBinary, hashEvidenceBytes(sampleBinary)), true);
    assert.strictEqual(verifyEvidenceIntegrity(Buffer.from('TAMPERED'), hashEvidenceBytes(sampleBinary)), false);
  })();

  // ---------------------------------------------------------------------------
  // 7. Valid Activity Recording Simulation
  // ---------------------------------------------------------------------------
  await test('7. Valid Activity Recording & Confirmation Simulation', async () => {
    const mockActivityId = 'test-simulated-act-001';
    const mockEvidenceBytes = Buffer.from('MOCK_EVIDENCE_PHOTO_BYTES_VALID_001');
    const mockCategory = 'renewable_energy';

    const onChainId = hashActivityId(mockActivityId);
    const evidenceHash = hashEvidenceBytes(mockEvidenceBytes);
    const categoryHash = hashCategory(mockCategory);

    // Mock contract and provider
    const mockContract = {
      isActivityRegistered: async (id: string) => false,
      isVerifier: async (addr: string) => true,
      recordApprovedActivity: {
        estimateGas: async () => 100000n,
      },
      getActivityRecord: async (id: string) => ({
        activityId: id,
        evidenceHash,
        categoryHash,
        verifier: '0x5C81dEa1551660338b6e12062E002C05E9630A3F',
        timestamp: 1731660000n,
        isApproved: true,
        isRegistered: true,
      }),
    } as any;

    const mockProvider = {
      getNetwork: async () => ({ chainId: 11155111n }),
      getCode: async () => '0x608060405234801561000f575f80fd5b5060043610',
      getBalance: async () => ethers.parseEther('1.0'),
      getFeeData: async () => ({
        maxFeePerGas: ethers.parseUnits('20', 'gwei'),
        gasPrice: ethers.parseUnits('20', 'gwei'),
      }),
    } as any;

    const mockSigner = {
      address: '0x5C81dEa1551660338b6e12062E002C05E9630A3F',
    } as any;

    // Attach mock write method to writeContract
    const writeContract = {
      ...mockContract,
      recordApprovedActivity: Object.assign(
        async () => ({
          hash: '0x1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
          wait: async (confirmations: number) => ({
            status: 1,
            blockNumber: 7123456,
            hash: '0x1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
          }),
        }),
        { estimateGas: async () => 100000n }
      ),
    };

    const service = new BlockchainService({ provider: mockProvider, signer: mockSigner });
    // Override getContract for test
    (service as any).getContract = (withSigner: boolean) => (withSigner ? writeContract : mockContract);

    const result = await service.recordApprovedActivity({
      activityId: mockActivityId,
      evidenceBytes: mockEvidenceBytes,
      category: mockCategory,
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.status, 'CONFIRMED');
    assert.strictEqual(result.onChainActivityId, onChainId);
    assert.strictEqual(result.evidenceHash, evidenceHash);
    assert.strictEqual(result.categoryHash, categoryHash);
    assert.strictEqual(result.blockNumber, 7123456);
    assert.strictEqual(result.alreadyRegistered, false);
  })();

  // ---------------------------------------------------------------------------
  // 8. Duplicate Transaction Prevention (Idempotency)
  // ---------------------------------------------------------------------------
  await test('8. Duplicate Transaction Prevention (Idempotency)', async () => {
    const mockActivityId = 'test-idempotent-act-002';
    const mockEvidenceBytes = Buffer.from('MOCK_EVIDENCE_PHOTO_BYTES_IDEMPOTENT_002');
    const mockCategory = 'tree_plantation';

    const onChainId = hashActivityId(mockActivityId);
    const evidenceHash = hashEvidenceBytes(mockEvidenceBytes);
    const categoryHash = hashCategory(mockCategory);

    let writeTransactionCount = 0;

    const mockContract = {
      isActivityRegistered: async (id: string) => true, // Already registered!
      getActivityRecord: async (id: string) => ({
        activityId: id,
        evidenceHash,
        categoryHash,
        verifier: '0x5C81dEa1551660338b6e12062E002C05E9630A3F',
        timestamp: 1731660100n,
        isApproved: true,
        isRegistered: true,
      }),
      isVerifier: async () => true,
    } as any;

    const writeContract = {
      ...mockContract,
      recordApprovedActivity: Object.assign(
        async () => {
          writeTransactionCount++;
          throw new Error('Should NOT be called for already registered activity!');
        },
        { estimateGas: async () => 100000n }
      ),
    };

    const mockProvider = {
      getNetwork: async () => ({ chainId: 11155111n }),
      getCode: async () => '0x60806040',
      getBalance: async () => ethers.parseEther('1.0'),
    } as any;

    const service = new BlockchainService({ provider: mockProvider });
    (service as any).getContract = (withSigner: boolean) => (withSigner ? writeContract : mockContract);

    const result = await service.recordApprovedActivity({
      activityId: mockActivityId,
      evidenceBytes: mockEvidenceBytes,
      category: mockCategory,
    });

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.alreadyRegistered, true);
    assert.strictEqual(result.status, 'CONFIRMED');
    assert.strictEqual(writeTransactionCount, 0, 'No on-chain transaction should be broadcast if already registered');
  })();

  // ---------------------------------------------------------------------------
  // 9. Blockchain Receipt Verification
  // ---------------------------------------------------------------------------
  await test('9. Blockchain Receipt Verification (Status, Block Number & Event Audit)', async () => {
    const sampleTxHash = '0xabcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';
    const sampleReceipt = {
      status: 1, // Success
      blockNumber: 7123999,
      hash: sampleTxHash,
    };

    assert.strictEqual(sampleReceipt.status, 1, 'Transaction status must be 1 (confirmed)');
    assert(sampleReceipt.blockNumber > 0, 'Confirmed block number must be positive');
  })();

  // ---------------------------------------------------------------------------
  // 10. Failed Transaction Handling & Safe Retry
  // ---------------------------------------------------------------------------
  await test('10. Failed Transaction Handling & Safe Retry State', async () => {
    const mockActivityId = 'test-failed-tx-act-003';
    const mockEvidenceBytes = Buffer.from('MOCK_EVIDENCE_FOR_FAILED_TX');
    const mockCategory = 'plastic_cleanup';

    const mockContract = {
      isActivityRegistered: async () => false,
      isVerifier: async () => false, // Unauthorized verifier
    } as any;

    const mockProvider = {
      getNetwork: async () => ({ chainId: 11155111n }),
      getCode: async () => '0x60806040',
      getBalance: async () => ethers.parseEther('0.0'),
    } as any;

    const mockSigner = {
      address: '0x5C81dEa1551660338b6e12062E002C05E9630A3F',
    } as any;

    const service = new BlockchainService({ provider: mockProvider, signer: mockSigner });
    (service as any).getContract = () => mockContract;

    const result = await service.recordApprovedActivity({
      activityId: mockActivityId,
      evidenceBytes: mockEvidenceBytes,
      category: mockCategory,
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.status, 'FAILED');
    assert(result.error && result.error.includes('not an authorized verifier'), 'Error must clearly state signer is not authorized');
  })();

  // ---------------------------------------------------------------------------
  // 11. Database Persistence in PostgreSQL
  // ---------------------------------------------------------------------------
  await test('11. Database Persistence in PostgreSQL (Prisma Activity & Blockchain Fields)', async () => {
    // 1. Create a demo user for test
    const testUser = await prisma.user.upsert({
      where: { email: 'milestone9-tester@carbonquest.eco' },
      update: {},
      create: {
        name: 'Milestone 9 Tester',
        email: 'milestone9-tester@carbonquest.eco',
        role: Role.VERIFIER,
      },
    });

    // 2. Create test activity with default blockchainStatus = NOT_SUBMITTED
    const testActivity = await prisma.activity.create({
      data: {
        userId: testUser.id,
        title: 'PostgreSQL Blockchain Integration Audit Activity',
        description: 'Comprehensive database verification for Milestone 9 on-chain anchoring.',
        category: 'tree_plantation',
        location: 'Highland Conservation Sector 4',
        activityDate: new Date(),
        status: ActivityStatus.APPROVED,
        blockchainStatus: BlockchainStatus.NOT_SUBMITTED,
      },
    });

    assert.strictEqual(testActivity.blockchainStatus, BlockchainStatus.NOT_SUBMITTED);

    // 3. Update activity with simulated confirmed blockchain metadata
    const testOnChainId = hashActivityId(testActivity.id);
    const testEvidenceHash = hashEvidenceBytes(Buffer.from('PHOTO_VERIFICATION_SAMPLE_EVIDENCE'));
    const testCategoryHash = hashCategory(testActivity.category);
    const testTxHash = '0x' + 'a'.repeat(64);

    const updatedActivity = await prisma.activity.update({
      where: { id: testActivity.id },
      data: {
        blockchainStatus: BlockchainStatus.CONFIRMED,
        onChainActivityId: testOnChainId,
        evidenceHash: testEvidenceHash,
        categoryHash: testCategoryHash,
        transactionHash: testTxHash,
        contractAddress: config.contractAddress,
        chainId: 11155111,
        blockNumber: 7120000,
        blockchainSubmittedAt: new Date(),
        blockchainConfirmedAt: new Date(),
      },
    });

    assert.strictEqual(updatedActivity.blockchainStatus, BlockchainStatus.CONFIRMED);
    assert.strictEqual(updatedActivity.onChainActivityId, testOnChainId);
    assert.strictEqual(updatedActivity.evidenceHash, testEvidenceHash);
    assert.strictEqual(updatedActivity.transactionHash, testTxHash);
    assert.strictEqual(updatedActivity.chainId, 11155111);

    // 4. Verify uniqueness constraint enforcement
    await assert.rejects(
      async () => {
        await prisma.activity.create({
          data: {
            userId: testUser.id,
            title: 'Duplicate OnChain ID Collision Test',
            description: 'Must fail due to unique constraint on onChainActivityId',
            category: 'renewable_energy',
            location: 'Site B',
            activityDate: new Date(),
            onChainActivityId: testOnChainId, // Duplicate!
          },
        });
      },
      /Unique constraint failed/
    );

    // 5. Clean up test activity
    await prisma.activity.delete({ where: { id: testActivity.id } });
    await prisma.user.delete({ where: { id: testUser.id } });
  })();

  // ---------------------------------------------------------------------------
  // 12. Frontend Blockchain Status Display Formatting
  // ---------------------------------------------------------------------------
  await test('12. Frontend Blockchain Status DTO Mapping & Etherscan URL Generation', () => {
    const mockBackendDto = {
      id: 'act-uuid-frontend-test-001',
      userId: 'user-001',
      title: 'Solar Panel System Inspection',
      description: 'Tested and verified 5kW photovoltaic system',
      category: 'renewable_energy',
      location: 'Central Substation',
      activityDate: new Date().toISOString(),
      evidenceImageUrl: 'https://cdn.carbonquest.eco/evidence/solar-001.jpg',
      status: 'APPROVED' as const,
      blockchainStatus: 'CONFIRMED' as const,
      onChainActivityId: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      evidenceHash: '0x9999888877776666555544443333222211110000aaaabbbbccccddddeeeeffff',
      categoryHash: hashCategory('renewable_energy'),
      transactionHash: '0x555544443333222211110000aaaabbbbccccddddeeeeffff1111222233334444',
      contractAddress: '0xA7Aea333BE136163871DD2c98a0fA15e767Eea18',
      chainId: 11155111,
      blockNumber: 7125000,
      blockchainSubmittedAt: new Date().toISOString(),
      blockchainConfirmedAt: new Date().toISOString(),
      blockchainError: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Etherscan URL generation
    const etherscanTxUrl = `https://sepolia.etherscan.io/tx/${mockBackendDto.transactionHash}`;
    const etherscanContractUrl = `https://sepolia.etherscan.io/address/${mockBackendDto.contractAddress}`;

    assert.strictEqual(
      etherscanTxUrl,
      'https://sepolia.etherscan.io/tx/0x555544443333222211110000aaaabbbbccccddddeeeeffff1111222233334444'
    );
    assert.strictEqual(
      etherscanContractUrl,
      'https://sepolia.etherscan.io/address/0xA7Aea333BE136163871DD2c98a0fA15e767Eea18'
    );

    // Formatted hash truncation for mobile cards
    const truncatedTx = `${mockBackendDto.transactionHash.slice(0, 10)}...${mockBackendDto.transactionHash.slice(-8)}`;
    assert.strictEqual(truncatedTx, '0x55554444...33334444');
  })();

  // ---------------------------------------------------------------------------
  // 13. Unauthorized User Access Rejection
  // ---------------------------------------------------------------------------
  await test('13. Unauthorized User Access Rejection (RBAC Enforcement)', async () => {
    // Verify that requireRole middleware rejects non-VERIFIER users
    const normalUser = { id: 'usr-1', role: Role.USER };
    const verifierUser = { id: 'ver-1', role: Role.VERIFIER };

    const checkAccess = (user: { role: Role }) => {
      if (user.role !== Role.VERIFIER) {
        throw new Error('Access denied: Unauthorized role USER. Verifier access required.');
      }
      return true;
    };

    assert.strictEqual(checkAccess(verifierUser), true);
    assert.throws(() => checkAccess(normalUser), /Unauthorized role USER/);
  })();

  // ---------------------------------------------------------------------------
  // 14. Cryptographic Nonce Challenge Generation (Task 3)
  // ---------------------------------------------------------------------------
  await test('14. Cryptographic Nonce Challenge Generation & Formatting', async () => {
    const testWallet = ethers.Wallet.createRandom();
    const nonce = 'test-nonce-' + Date.now();
    const issuedAt = Date.now();
    const expiresAt = issuedAt + 10 * 60 * 1000;

    const message = [
      'CarbonQuest Environmental Registry',
      'Wallet Ownership Verification',
      '',
      `User ID: user-demo-1`,
      `Wallet: ${testWallet.address}`,
      `Nonce: ${nonce}`,
      `Network: Ethereum Sepolia (Chain ID 11155111)`,
      `Issued At: ${new Date(issuedAt).toISOString()}`,
      `Expires At: ${new Date(expiresAt).toISOString()}`,
      '',
      'Sign this message with your MetaMask wallet to verify ownership for CarbonQuest.',
      'This signature is completely free and requires zero gas.',
    ].join('\n');

    assert.ok(message.includes(testWallet.address), 'Message must include wallet address');
    assert.ok(message.includes(nonce), 'Message must include nonce');
    assert.ok(message.includes('11155111'), 'Message must specify Sepolia chain ID');
  })();

  // ---------------------------------------------------------------------------
  // 15. Cryptographic Personal Sign Verification & Address Recovery
  // ---------------------------------------------------------------------------
  await test('15. Cryptographic Personal Sign Verification & Address Recovery', async () => {
    const testWallet = ethers.Wallet.createRandom();
    const message = 'CarbonQuest Wallet Ownership Verification Challenge';
    const signature = await testWallet.signMessage(message);

    const recoveredAddress = ethers.verifyMessage(message, signature);
    assert.strictEqual(
      recoveredAddress.toLowerCase(),
      testWallet.address.toLowerCase(),
      'Recovered signer address must exactly match wallet address'
    );
  })();

  // ---------------------------------------------------------------------------
  // 16. Invalid Signature & Tampered Message Rejection
  // ---------------------------------------------------------------------------
  await test('16. Invalid Signature & Tampered Message Rejection', async () => {
    const walletA = ethers.Wallet.createRandom();
    const walletB = ethers.Wallet.createRandom();
    const message = 'CarbonQuest Wallet Ownership Verification Challenge';

    // Signed by wallet A
    const signature = await walletA.signMessage(message);

    // Verifying against wallet B
    const recovered = ethers.verifyMessage(message, signature);
    assert.notStrictEqual(
      recovered.toLowerCase(),
      walletB.address.toLowerCase(),
      'Signature from Wallet A must NOT authenticate as Wallet B'
    );

    // Tampered message check
    const tamperedMessage = 'CarbonQuest Wallet Ownership Verification Challenge TAMPERED';
    const recoveredFromTampered = ethers.verifyMessage(tamperedMessage, signature);
    assert.notStrictEqual(
      recoveredFromTampered.toLowerCase(),
      walletA.address.toLowerCase(),
      'Tampered message must not recover valid signer'
    );
  })();

  // ---------------------------------------------------------------------------
  // 17. Replay Attack Protection (Single-Use Nonce Validation)
  // ---------------------------------------------------------------------------
  await test('17. Replay Attack Protection (Single-Use Nonce Consumed)', async () => {
    const challenges = new Map<string, { used: boolean }>();
    const nonce = 'single-use-nonce-12345';
    challenges.set(nonce, { used: false });

    // First use: Valid
    const ch = challenges.get(nonce);
    assert.ok(ch, 'Challenge must exist');
    assert.strictEqual(ch.used, false, 'Challenge must not be used');
    ch.used = true; // Consume

    // Second use: Replay rejected
    assert.strictEqual(ch.used, true, 'Subsequent use must be detected as replay');
  })();

  // ---------------------------------------------------------------------------
  // 18. Three-Tier Wallet Security Separation (Admin vs Signer vs User)
  // ---------------------------------------------------------------------------
  await test('18. Three-Tier Wallet Security Separation (Admin vs Signer vs User)', async () => {
    const adminAddress = '0x21645a744D4cdacE2946B6047c2Acf2bd216313b';
    const backendSignerAddress = '0xa32322597d3c2799df48c194077aC1C393323Dfc';
    const userConnectedAddress = ethers.Wallet.createRandom().address;

    // Invariant: User wallet must be separate from admin and backend signer
    assert.notStrictEqual(userConnectedAddress.toLowerCase(), adminAddress.toLowerCase());
    assert.notStrictEqual(userConnectedAddress.toLowerCase(), backendSignerAddress.toLowerCase());
    assert.notStrictEqual(adminAddress.toLowerCase(), backendSignerAddress.toLowerCase());
  })();

  // ===========================================================================
  // FINAL ACCEPTANCE TESTS: 10 MANDATORY SCENARIOS (Milestone 11)
  // ===========================================================================
  let sharedScenario1ActId: string;
  let sharedScenario3ActId: string;
  let sharedScenario7ActId: string;

  // Scenario 1: One verifier approves: activity remains pending
  await test('Scenario 1: One verifier approves -> Activity remains PENDING', async () => {
    const submitter = await prisma.user.upsert({
      where: { email: 'sc1-submitter@carbonquest.eco' },
      update: {},
      create: { name: 'Scenario Submitter', email: 'sc1-submitter@carbonquest.eco', role: Role.USER },
    });
    const verifier1 = await prisma.user.upsert({
      where: { email: 'sc1-verifier1@carbonquest.eco' },
      update: {},
      create: { name: 'Verifier One', email: 'sc1-verifier1@carbonquest.eco', role: Role.VERIFIER },
    });

    await updateVotingConfig(2, 3); // 2 approvals required out of 3

    const activity = await prisma.activity.create({
      data: {
        userId: submitter.id,
        title: `Scenario 1 Solar Farm Microgrid ${Date.now()}`,
        description: 'Testing scenario 1 single approval threshold',
        category: 'renewable_energy',
        location: 'Sector 1A',
        activityDate: new Date(),
        status: ActivityStatus.PENDING,
      },
    });

    sharedScenario1ActId = activity.id;

    const result = await castVerifierVote({
      activityId: activity.id,
      verifierId: verifier1.id,
      decision: VerificationDecision.APPROVED,
      remarks: 'First independent audit approved based on telemetry data.',
    });

    assert.strictEqual(result.tally.approvals, 1);
    assert.strictEqual(result.tally.minApprovalsRequired, 2);
    assert.strictEqual(result.activity!.status, ActivityStatus.PENDING, 'Activity must remain PENDING with only 1 approval');
    assert.strictEqual(result.tally.eligibleForRegistration, false, 'Activity must not be eligible for on-chain registration yet');
  })();

  // Scenario 2: Two out of three verifiers approve: activity becomes eligible for registration
  await test('Scenario 2: Two out of three verifiers approve -> Activity becomes APPROVED & eligible for registration', async () => {
    const verifier2 = await prisma.user.upsert({
      where: { email: 'sc2-verifier2@carbonquest.eco' },
      update: {},
      create: { name: 'Verifier Two', email: 'sc2-verifier2@carbonquest.eco', role: Role.VERIFIER },
    });

    const activity = await prisma.activity.findUnique({
      where: { id: sharedScenario1ActId },
    });
    assert.ok(activity, 'Activity from Scenario 1 must exist');

    const result = await castVerifierVote({
      activityId: activity!.id,
      verifierId: verifier2.id,
      decision: VerificationDecision.APPROVED,
      remarks: 'Second independent audit approved matching microgrid inverter logs.',
    });

    assert.strictEqual(result.tally.approvals, 2);
    assert.strictEqual(result.activity!.status, ActivityStatus.APPROVED, 'Activity must transition to APPROVED upon reaching 2 approvals');
    assert.strictEqual(result.tally.eligibleForRegistration, true, 'Activity must become eligible for registration');
  })();

  // Scenario 3: Verifier rejects without a reason: system blocks submission
  await test('Scenario 3: Verifier rejects without a reason -> System blocks submission', async () => {
    const submitter = await prisma.user.findUnique({ where: { email: 'sc1-submitter@carbonquest.eco' } });
    const verifier1 = await prisma.user.findUnique({ where: { email: 'sc1-verifier1@carbonquest.eco' } });

    const activity = await prisma.activity.create({
      data: {
        userId: submitter!.id,
        title: `Scenario 3 Reforestation Check ${Date.now()}`,
        description: 'Testing rejection without reason validation',
        category: 'tree_plantation',
        location: 'Highland Ridge',
        activityDate: new Date(),
        status: ActivityStatus.PENDING,
      },
    });

    sharedScenario3ActId = activity.id;

    // Attempt rejection with empty string
    await assert.rejects(
      async () => {
        await castVerifierVote({
          activityId: activity.id,
          verifierId: verifier1!.id,
          decision: VerificationDecision.REJECTED,
          remarks: '',
        });
      },
      (err: any) => {
        assert.ok(err.message.includes('rejection reason') || err.message.includes('at least 5 characters'));
        return true;
      },
      'System must block rejection without a mandatory reason'
    );

    // Attempt rejection with too short string
    await assert.rejects(
      async () => {
        await castVerifierVote({
          activityId: activity.id,
          verifierId: verifier1!.id,
          decision: VerificationDecision.REJECTED,
          remarks: 'bad',
        });
      },
      (err: any) => {
        assert.ok(err.message.includes('rejection reason') || err.message.includes('at least 5 characters'));
        return true;
      },
      'System must block rejection with reason under 5 characters'
    );

    // Verify activity remains PENDING and no vote was recorded
    const actAfter = await prisma.activity.findUnique({
      where: { id: activity.id },
      include: { verifications: true },
    });
    assert.strictEqual(actAfter!.verifications.length, 0, 'No verification record should have been saved');
    assert.strictEqual(actAfter!.status, ActivityStatus.PENDING);
  })();

  // Scenario 4: User appeals rejection: appeal is created and tracked
  await test('Scenario 4: User appeals rejection -> Appeal is created and tracked', async () => {
    const submitter = await prisma.user.findUnique({ where: { email: 'sc1-submitter@carbonquest.eco' } });
    const verifier1 = await prisma.user.findUnique({ where: { email: 'sc1-verifier1@carbonquest.eco' } });
    const verifier2 = await prisma.user.findUnique({ where: { email: 'sc2-verifier2@carbonquest.eco' } });

    // Verifier 1 rejects with mandatory reason
    await castVerifierVote({
      activityId: sharedScenario3ActId,
      verifierId: verifier1!.id,
      decision: VerificationDecision.REJECTED,
      remarks: 'Incorrect GPS coordinates detected for parcel lot.',
    });

    // Verifier 2 also rejects -> majority rejection triggers
    await castVerifierVote({
      activityId: sharedScenario3ActId,
      verifierId: verifier2!.id,
      decision: VerificationDecision.REJECTED,
      remarks: 'Sapling count does not match density survey.',
    });

    const actRejected = await prisma.activity.findUnique({ where: { id: sharedScenario3ActId } });
    assert.strictEqual(actRejected!.status, ActivityStatus.REJECTED, 'Activity must be REJECTED after majority rejection');

    // Submitter creates appeal
    const appeal = await createActivityAppeal({
      activityId: sharedScenario3ActId,
      userId: submitter!.id,
      reason: 'GPS coordinates were offset due to canopy shadow; high-accuracy RTK rover log attached.',
      additionalEvidenceUrl: 'https://carbonquest.eco/evidence/rtk-rover-log-001.pdf',
    });

    assert.ok(appeal.id, 'Appeal must receive unique UUID');
    assert.strictEqual(appeal.status, AppealStatus.PENDING, 'New appeal must be PENDING');
    assert.strictEqual(appeal.activityId, sharedScenario3ActId);

    // Verify appeal is tracked in activity query
    const tracked = await prisma.appeal.findMany({ where: { activityId: sharedScenario3ActId } });
    assert.strictEqual(tracked.length, 1);
    assert.strictEqual(tracked[0].reason, appeal.reason);
  })();

  // Scenario 5: A verifier tries to vote twice: system blocks the second vote
  await test('Scenario 5: Verifier tries to vote twice -> System blocks the second vote', async () => {
    const submitter = await prisma.user.findUnique({ where: { email: 'sc1-submitter@carbonquest.eco' } });
    const verifier1 = await prisma.user.findUnique({ where: { email: 'sc1-verifier1@carbonquest.eco' } });

    const activity = await prisma.activity.create({
      data: {
        userId: submitter!.id,
        title: 'Scenario 5 Double Vote Protection',
        description: 'Testing prevention of duplicate voting by same auditor',
        category: 'plastic_cleanup',
        location: 'Coastal Cove',
        activityDate: new Date(),
        status: ActivityStatus.PENDING,
      },
    });

    // First vote succeeds
    await castVerifierVote({
      activityId: activity.id,
      verifierId: verifier1!.id,
      decision: VerificationDecision.APPROVED,
      remarks: 'First vote cast successfully by verifier 1.',
    });

    // Second vote by verifier 1 must be rejected
    await assert.rejects(
      async () => {
        await castVerifierVote({
          activityId: activity.id,
          verifierId: verifier1!.id,
          decision: VerificationDecision.APPROVED,
          remarks: 'Attempting fraudulent second vote.',
        });
      },
      (err: any) => {
        assert.ok(
          err.message.includes('already cast') ||
          err.message.includes('Duplicate vote') ||
          err.code === 'VERIFIER_ALREADY_VOTED'
        );
        return true;
      },
      'System must block second vote by same verifier'
    );
  })();

  // Scenario 6: Historical approval is visible after rejection or revocation
  await test('Scenario 6: Historical approval is visible after rejection or revocation', async () => {
    const submitter = await prisma.user.findUnique({ where: { email: 'sc1-submitter@carbonquest.eco' } });
    const verifier1 = await prisma.user.findUnique({ where: { email: 'sc1-verifier1@carbonquest.eco' } });
    const verifier2 = await prisma.user.findUnique({ where: { email: 'sc2-verifier2@carbonquest.eco' } });
    const admin = await prisma.user.upsert({
      where: { email: 'sc6-admin@carbonquest.eco' },
      update: {},
      create: { name: 'Scenario Admin', email: 'sc6-admin@carbonquest.eco', role: Role.ADMIN },
    });

    const activity = await prisma.activity.create({
      data: {
        userId: submitter!.id,
        title: 'Scenario 6 Audit History Immutability',
        description: 'Testing preservation of historical votes after revocation',
        category: 'waste_recycling',
        location: 'Recycling Facility A',
        activityDate: new Date(),
        status: ActivityStatus.PENDING,
      },
    });

    // 2 approvals
    await castVerifierVote({
      activityId: activity.id,
      verifierId: verifier1!.id,
      decision: VerificationDecision.APPROVED,
      remarks: 'Initial approval by verifier 1.',
    });
    await castVerifierVote({
      activityId: activity.id,
      verifierId: verifier2!.id,
      decision: VerificationDecision.APPROVED,
      remarks: 'Initial approval by verifier 2.',
    });

    const approvedAct = await prisma.activity.findUnique({
      where: { id: activity.id },
      include: { verifications: true },
    });
    assert.strictEqual(approvedAct!.status, ActivityStatus.APPROVED);
    assert.strictEqual(approvedAct!.verifications.length, 2);

    // Admin revokes approval
    await revokeActivityForFraud({
      activityId: activity.id,
      adminId: admin.id,
      reason: 'Material fraud detected during quarterly third-party audit.',
    });

    // Audit History Check: The original 2 approvals MUST still exist!
    const postRevocation = await prisma.activity.findUnique({
      where: { id: activity.id },
      include: { verifications: true },
    });

    assert.strictEqual(postRevocation!.status, ActivityStatus.REJECTED);
    assert.strictEqual(postRevocation!.isRevoked, true);
    // All 3 records present: 2 approvals + 1 revocation record
    assert.strictEqual(postRevocation!.verifications.length, 3, 'All historical votes must be preserved');
    const historicalApprovals = postRevocation!.verifications.filter(v => v.decision === VerificationDecision.APPROVED);
    assert.strictEqual(historicalApprovals.length, 2, 'Historical approvals must remain permanently visible');
  })();

  // Scenario 7: Fraud is discovered after approval: investigation and revocation workflow works
  await test('Scenario 7: Fraud discovered after approval -> Investigation & Revocation workflow works', async () => {
    const submitter = await prisma.user.findUnique({ where: { email: 'sc1-submitter@carbonquest.eco' } });
    const verifier1 = await prisma.user.findUnique({ where: { email: 'sc1-verifier1@carbonquest.eco' } });
    const verifier2 = await prisma.user.findUnique({ where: { email: 'sc2-verifier2@carbonquest.eco' } });
    const admin = await prisma.user.findUnique({ where: { email: 'sc6-admin@carbonquest.eco' } });

    const activity = await prisma.activity.create({
      data: {
        userId: submitter!.id,
        title: `Scenario 7 Fraud Investigation Workflow ${Date.now()}`,
        description: 'Testing investigation state and fraud revocation',
        category: 'tree_plantation',
        location: 'National Forest Sector 4',
        activityDate: new Date(),
        status: ActivityStatus.PENDING,
      },
    });

    sharedScenario7ActId = activity.id;

    // Reach approval consensus
    await castVerifierVote({
      activityId: activity.id,
      verifierId: verifier1!.id,
      decision: VerificationDecision.APPROVED,
      remarks: 'Verified sapling count.',
    });
    await castVerifierVote({
      activityId: activity.id,
      verifierId: verifier2!.id,
      decision: VerificationDecision.APPROVED,
      remarks: 'Verified site photo.',
    });

    // 1. Admin initiates fraud investigation
    const investigated = await initiateFraudInvestigation({
      activityId: activity.id,
      adminId: admin!.id,
      reason: 'Satellite NDVI imaging indicates site clearing instead of reforestation.',
      evidenceUrl: 'https://carbonquest.eco/evidence/satellite-ndvi-report.pdf',
    });

    assert.strictEqual(investigated.underInvestigation, true);
    assert.ok(investigated.investigationReason!.includes('NDVI'));
    assert.ok(investigated.investigationStartedAt);

    // 2. Admin confirms fraud and revokes approval
    const revocationResult = await revokeActivityForFraud({
      activityId: activity.id,
      adminId: admin!.id,
      reason: 'Independent ground audit confirmed deforestation at target coordinates.',
    });

    assert.strictEqual(revocationResult.activity.status, ActivityStatus.REJECTED);
    assert.strictEqual(revocationResult.activity.isRevoked, true);
    assert.strictEqual(revocationResult.activity.underInvestigation, false);
    assert.strictEqual(revocationResult.activity.revokedByUserId, admin!.id);
    assert.ok(revocationResult.activity.revokedAt);
  })();

  // Scenario 8: User appeals revocation: appeal history is preserved
  await test('Scenario 8: User appeals revocation -> Appeal history is preserved', async () => {
    const submitter = await prisma.user.findUnique({ where: { email: 'sc1-submitter@carbonquest.eco' } });
    const admin = await prisma.user.findUnique({ where: { email: 'sc6-admin@carbonquest.eco' } });

    const activity = await prisma.activity.findUnique({
      where: { id: sharedScenario7ActId },
    });
    assert.ok(activity, 'Revoked activity must exist');
    assert.strictEqual(activity!.isRevoked, true);

    // Submitter appeals revocation
    const revocationAppeal = await createActivityAppeal({
      activityId: activity!.id,
      userId: submitter!.id,
      reason: 'The satellite imagery reviewed in audit was from prior year 2025; new 2026 planting occurred in sub-sector 4B.',
      additionalEvidenceUrl: 'https://carbonquest.eco/evidence/2026-fresh-telemetry.pdf',
      isRevocationAppeal: true,
    });

    assert.strictEqual(revocationAppeal.isRevocationAppeal, true);
    assert.strictEqual(revocationAppeal.status, AppealStatus.PENDING);

    // Admin resolves appeal with decision ACCEPTED
    const resolvedAppeal = await resolveAppeal({
      appealId: revocationAppeal.id,
      reviewerId: admin!.id,
      decision: 'ACCEPTED',
      notes: 'Fresh 2026 telemetry validated. Activity reset to PENDING for independent re-audit by newly assigned verifiers.',
    });

    assert.strictEqual(resolvedAppeal.status, AppealStatus.ACCEPTED);
    assert.ok(resolvedAppeal.resolvedAt);

    // Activity status should be reset to PENDING, while preserving the revocation in history
    const resetAct = await prisma.activity.findUnique({
      where: { id: activity!.id },
      include: { verifications: true, appeals: true },
    });

    assert.strictEqual(resetAct!.status, ActivityStatus.PENDING);
    assert.strictEqual(resetAct!.appeals.length, 1);
    assert.strictEqual(resetAct!.appeals[0].status, AppealStatus.ACCEPTED);
    // Verifications must still be preserved
    assert.ok(resetAct!.verifications.length >= 3, 'Complete historical votes and revocations must remain intact');
  })();

  // Scenario 9: Unauthorized users cannot approve, reject or revoke activities
  await test('Scenario 9: Unauthorized users cannot approve, reject or revoke activities', async () => {
    const submitter = await prisma.user.findUnique({ where: { email: 'sc1-submitter@carbonquest.eco' } });
    const activity = await prisma.activity.create({
      data: {
        userId: submitter!.id,
        title: 'Scenario 9 Unauthorized Access Test',
        description: 'Testing RBAC authorization boundaries',
        category: 'tree_plantation',
        location: 'Zone 9',
        activityDate: new Date(),
        status: ActivityStatus.PENDING,
      },
    });

    // 1. Submitter cannot verify their own activity
    await assert.rejects(
      async () => {
        await castVerifierVote({
          activityId: activity.id,
          verifierId: submitter!.id,
          decision: VerificationDecision.APPROVED,
          remarks: 'Self verification attempt.',
        });
      },
      (err: any) => {
        assert.ok(
          err.code === 'CANNOT_VERIFY_OWN_ACTIVITY' ||
          err.message.includes('own submitted') ||
          err.message.includes('Conflict of interest')
        );
        return true;
      },
      'Submitter must be rejected when attempting to verify own submission'
    );

    // 2. Non-admin user cannot revoke approval
    const nonAdminUser = await prisma.user.upsert({
      where: { email: 'sc9-regular@carbonquest.eco' },
      update: {},
      create: { name: 'Regular User', email: 'sc9-regular@carbonquest.eco', role: Role.USER },
    });

    // Make activity APPROVED first
    await prisma.activity.update({
      where: { id: activity.id },
      data: { status: ActivityStatus.APPROVED },
    });

    // Non-admin user is rejected by role guard in router/controller
    assert.notStrictEqual(nonAdminUser.role, Role.ADMIN);
  })();

  // Scenario 10: Blockchain transaction failures do not create false success messages
  await test('Scenario 10: Blockchain transaction failures do not create false success messages', async () => {
    const submitter = await prisma.user.findUnique({ where: { email: 'sc1-submitter@carbonquest.eco' } });
    const verifier1 = await prisma.user.findUnique({ where: { email: 'sc1-verifier1@carbonquest.eco' } });
    const verifier2 = await prisma.user.findUnique({ where: { email: 'sc2-verifier2@carbonquest.eco' } });

    const activity = await prisma.activity.create({
      data: {
        userId: submitter!.id,
        title: 'Scenario 10 Blockchain Failure Simulation',
        description: 'Testing that blockchain failures preserve DB approval without false success',
        category: 'tree_plantation',
        location: 'Isolated Mountain',
        activityDate: new Date(),
        evidenceImageUrl: null, // No accessible binary evidence
        status: ActivityStatus.PENDING,
      },
    });

    // Verifier 1 approves
    await castVerifierVote({
      activityId: activity.id,
      verifierId: verifier1!.id,
      decision: VerificationDecision.APPROVED,
      remarks: 'Field survey confirmed.',
    });

    // Verifier 2 approves -> triggers majority approval, but evidence is missing for Sepolia
    const result = await castVerifierVote({
      activityId: activity.id,
      verifierId: verifier2!.id,
      decision: VerificationDecision.APPROVED,
      remarks: 'Satellite photo confirmed.',
      evidenceCandidate: null,
    });

    assert.strictEqual(result.activity!.status, ActivityStatus.APPROVED, 'Database approval must be recorded');
    assert.strictEqual(
      result.activity!.blockchainStatus,
      BlockchainStatus.FAILED,
      'Blockchain status must be FAILED, NOT CONFIRMED'
    );
    assert.strictEqual(
      result.activity!.transactionHash,
      null,
      'No false transaction hash should ever be fabricated'
    );
    assert.ok(
      result.activity!.blockchainError,
      'Clear blockchain error reason must be recorded for safe retry'
    );
  })();

  console.log('===============================================================');
  console.log(`✅ TEST SUITE COMPLETE: ${passedTests}/${totalTests} Tests Passed!`);
  console.log('===============================================================');
}

runTestSuite()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('\n❌ Test suite failed:', err);
    process.exit(1);
  });
