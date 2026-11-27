/**
 * CarbonQuest Administrator Utility: Authorize Backend Signer Wallet
 * Milestone 9 - Backend and Blockchain Integration (Ethereum Sepolia)
 *
 * This script is executed by the CONTRACT ADMINISTRATOR wallet (deployer)
 * to grant VERIFIER_ROLE to the dedicated server-side backend signer wallet.
 *
 * Requirements Verified:
 * 1. Uses administrator wallet from contracts/.env (SEPOLIA_PRIVATE_KEY).
 * 2. Connects to Ethereum Sepolia, verifying chain ID is strictly 11155111.
 * 3. Targets contract 0xA7Aea333BE136163871DD2c98a0fA15e767Eea18.
 * 4. Authorizes dedicated backend signer 0xa32322597d3c2799df48c194077aC1C393323Dfc.
 * 5. Uses actual authorizeVerifier(address) function in deployed contract ABI.
 * 6. Checks whether signer is already authorized before sending transaction.
 * 7. Waits for transaction confirmation and verifies authorization afterward.
 * 8. Never logs or prints private keys.
 *
 * Usage:
 *   cd contracts
 *   npx hardhat run scripts/authorize-backend-signer.ts --network sepolia
 */

import { ethers, network } from 'hardhat';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables consistently from contracts/.env
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEFAULT_CONTRACT_ADDRESS = '0xA7Aea333BE136163871DD2c98a0fA15e767Eea18';
const DEFAULT_BACKEND_SIGNER = '0xa32322597d3c2799df48c194077aC1C393323Dfc';
const EXPECTED_SEPOLIA_CHAIN_ID = 11155111n;

async function main() {
  const networkName = network.name;
  console.log('===============================================================');
  console.log('🛡️  CarbonQuest: Authorize Dedicated Backend Signer');
  console.log('===============================================================');
  console.log(`📡 Target Network:     ${networkName}`);

  // 1. Pre-execution check: SEPOLIA_PRIVATE_KEY when targeting Sepolia
  if (networkName === 'sepolia') {
    const rawKey = process.env.SEPOLIA_PRIVATE_KEY?.trim();
    if (
      !rawKey ||
      rawKey === '' ||
      rawKey === 'your_testnet_private_key_here' ||
      rawKey === 'your_testnet_private_key_without_0x'
    ) {
      console.error('❌ Pre-execution error: Missing or unconfigured SEPOLIA_PRIVATE_KEY in contracts/.env.');
      console.error('💡 To authorize the backend signer on Sepolia:');
      console.error('   Set the administrator deployer private key in contracts/.env:');
      console.error('   SEPOLIA_PRIVATE_KEY="<admin-deployer-private-key>"');
      throw new Error('Pre-execution check failed: SEPOLIA_PRIVATE_KEY is missing or unconfigured.');
    }
  }

  // 2. Pre-execution check: Verify chain ID (must be exactly 11155111 for Sepolia)
  const networkData = await ethers.provider.getNetwork();
  const connectedChainId = networkData.chainId;
  console.log(`🔗 Connected Chain ID: ${connectedChainId.toString()}`);

  if (networkName === 'sepolia') {
    if (connectedChainId !== EXPECTED_SEPOLIA_CHAIN_ID) {
      console.error(
        `❌ Chain ID mismatch! Expected Sepolia (${EXPECTED_SEPOLIA_CHAIN_ID}), but RPC reported ${connectedChainId}.`
      );
      throw new Error(
        `Chain ID verification failed: Expected ${EXPECTED_SEPOLIA_CHAIN_ID} for Sepolia, got ${connectedChainId}. Aborting for safety.`
      );
    }
    console.log(`✅ Chain ID verified: Sepolia (${EXPECTED_SEPOLIA_CHAIN_ID})`);
  }

  // 3. Resolve and validate target contract address
  const rawContractAddress =
    process.env.CARBONQUEST_CONTRACT_ADDRESS?.trim() || DEFAULT_CONTRACT_ADDRESS;

  if (!ethers.isAddress(rawContractAddress)) {
    throw new Error(`Invalid contract address: ${rawContractAddress}`);
  }
  const contractAddress = ethers.getAddress(rawContractAddress);
  console.log(`📍 Contract Address:    ${contractAddress}`);

  // Verify contract bytecode exists on-chain
  const code = await ethers.provider.getCode(contractAddress);
  if (code === '0x' || code.length <= 2) {
    throw new Error(
      `No contract bytecode deployed at ${contractAddress} on chain ${connectedChainId}. Verify network and address.`
    );
  }
  console.log(`✅ Contract verified:   Bytecode present on-chain (${code.length} chars).`);

  // 4. Resolve and validate backend signer address
  const rawBackendSigner =
    process.env.BACKEND_SIGNER_ADDRESS?.trim() || DEFAULT_BACKEND_SIGNER;

  if (!ethers.isAddress(rawBackendSigner)) {
    throw new Error(`Invalid backend signer address: ${rawBackendSigner}`);
  }
  const backendSignerAddress = ethers.getAddress(rawBackendSigner);
  console.log(`👤 Signer to Authorize: ${backendSignerAddress}`);

  // 5. Retrieve administrator signer (from SEPOLIA_PRIVATE_KEY in hardhat.config.ts)
  const signers = await ethers.getSigners();
  if (!signers || signers.length === 0 || !signers[0]) {
    throw new Error(
      `No administrator signer available for network '${networkName}'. Ensure SEPOLIA_PRIVATE_KEY is set in contracts/.env.`
    );
  }
  const adminSigner = signers[0];
  console.log(`👑 Admin Caller:        ${adminSigner.address}`);

  const balance = await ethers.provider.getBalance(adminSigner.address);
  console.log(`💰 Admin Balance:       ${ethers.formatEther(balance)} ETH`);

  // Attach contract with admin signer
  const CarbonQuestRegistryFactory = await ethers.getContractFactory('CarbonQuestRegistry');
  const contract = CarbonQuestRegistryFactory.attach(contractAddress).connect(adminSigner) as any;

  // 6. Verify caller holds DEFAULT_ADMIN_ROLE
  const adminRole = await contract.DEFAULT_ADMIN_ROLE();
  const isAdmin = await contract.hasRole(adminRole, adminSigner.address);
  if (!isAdmin) {
    throw new Error(
      `Caller (${adminSigner.address}) does not possess DEFAULT_ADMIN_ROLE on contract ${contractAddress}. Only the administrator can authorize verifiers.`
    );
  }
  console.log(`✅ Admin verified:      Caller holds DEFAULT_ADMIN_ROLE.`);

  // 7. Check whether signer is ALREADY authorized before sending a transaction
  const alreadyAuthorized = await contract.isVerifier(backendSignerAddress);
  if (alreadyAuthorized) {
    console.log(`\nℹ️  Backend signer ${backendSignerAddress} is ALREADY an authorized on-chain verifier.`);
    console.log('   No transaction required. Authorization status: true.');
    console.log('===============================================================');
    return;
  }

  // 8. Estimate gas and verify admin balance sufficiency
  const feeData = await ethers.provider.getFeeData();
  const gasPrice = feeData.maxFeePerGas ?? feeData.gasPrice ?? ethers.parseUnits('20', 'gwei');

  let estimatedGas: bigint;
  try {
    estimatedGas = await contract.authorizeVerifier.estimateGas(backendSignerAddress);
  } catch (gasErr: any) {
    throw new Error(`Gas estimation for authorizeVerifier failed: ${gasErr.message}`);
  }

  const bufferedGas = (estimatedGas * 120n) / 100n;
  const estimatedCost = bufferedGas * gasPrice;

  console.log(`⛽ Estimated Gas:       ${estimatedGas.toString()} units (+20% buffer: ${bufferedGas.toString()})`);
  console.log(`📊 Current Gas Price:   ${ethers.formatUnits(gasPrice, 'gwei')} gwei`);
  console.log(`💵 Estimated Cost:      ${ethers.formatEther(estimatedCost)} ETH`);

  if (balance < estimatedCost) {
    throw new Error(
      `Administrator account (${adminSigner.address}) has insufficient ETH (${ethers.formatEther(balance)} ETH). Estimated cost: ${ethers.formatEther(estimatedCost)} ETH.`
    );
  }

  // 9. Execute authorizeVerifier on the deployed contract
  console.log(`\n⏳ Submitting authorizeVerifier("${backendSignerAddress}")...`);
  const tx = await contract.authorizeVerifier(backendSignerAddress, {
    gasLimit: bufferedGas,
  });
  console.log(`🔗 Transaction Hash:    ${tx.hash}`);

  // 10. Wait for block confirmation
  console.log('⏳ Waiting for block confirmation on Sepolia...');
  const receipt = await tx.wait(1);

  if (!receipt || receipt.status !== 1) {
    throw new Error(`Transaction reverted on-chain with status 0. TxHash: ${tx.hash}`);
  }
  console.log(`✅ Confirmed in Block:  #${receipt.blockNumber}`);

  // 11. Verify authorization afterward
  const nowAuthorized = await contract.isVerifier(backendSignerAddress);
  if (!nowAuthorized) {
    throw new Error(
      'Post-execution check failed: backend signer is still not reported as an authorized verifier.'
    );
  }

  console.log(`\n🎉 Success! Backend signer ${backendSignerAddress} is now officially authorized as an on-chain verifier.`);
  console.log(`📄 View on Etherscan:    https://sepolia.etherscan.io/tx/${tx.hash}`);
  console.log('===============================================================');
}

main().catch((err) => {
  console.error('\n❌ Authorization failed:', err.message || err);
  process.exit(1);
});
