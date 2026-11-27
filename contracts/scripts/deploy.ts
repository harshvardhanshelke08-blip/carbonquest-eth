/**
 * CarbonQuest Smart Contract Deployment Script
 * Milestone 7 - Sepolia Testnet & Local Hardhat Network Deployment
 *
 * Base Directory & Artifact Paths:
 * - Base Directory: Project Root (<workspace-root>)
 * - Deployment JSON: <project-root>/contracts/deployments/<network>.json
 * - Standalone ABI: <project-root>/contracts/abi/CarbonQuestRegistry.json
 * - Hardhat Artifact: Dynamically derived from hre.config.paths.artifacts
 *
 * Pre-deployment Safety Guarantees:
 * 1. Pre-deployment check for SEPOLIA_PRIVATE_KEY when deploying to Sepolia.
 * 2. Confirms connected chain ID is exactly 11155111 before Sepolia deployment.
 * 3. Fails safely with a clear error if no deployer account is available.
 * 4. Ensures deployer has sufficient funds for estimated deployment gas (with 20% safety margin).
 * 5. Saves deployment metadata and embedded ABI to:
 *    contracts/deployments/<network>.json
 * 6. Synchronizes standalone compiled ABI to:
 *    contracts/abi/CarbonQuestRegistry.json
 * 7. Keeps all credentials in environment variables (SEPOLIA_RPC_URL, SEPOLIA_PRIVATE_KEY).
 * 8. Never logs or exposes private keys.
 * 9. Fully supports local in-memory Hardhat and localhost deployments.
 *
 * Environment Note:
 * dotenv.config() loads .env from the current working directory by default.
 * When running from contracts/ (e.g. npm run deploy:sepolia), place configuration in contracts/.env.
 * When running from the project root, place configuration in .env.
 */

import hre, { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const networkName = network.name;

  // 1. Establish project root as base directory
  // deploy.ts is located at: <project-root>/contracts/scripts/deploy.ts
  const projectRoot = path.resolve(__dirname, "../..");
  const contractsDir = path.join(projectRoot, "contracts");

  console.log("==================================================");
  console.log("🌿 CarbonQuestRegistry Smart Contract Deployment");
  console.log("==================================================");
  console.log(`📁 Project Root:         ${projectRoot}`);
  console.log(`📡 Target Network:       ${networkName}`);

  // 2. Pre-deployment check: Validate SEPOLIA_PRIVATE_KEY if targeting Sepolia
  if (networkName === "sepolia") {
    const rawKey = process.env.SEPOLIA_PRIVATE_KEY?.trim();
    if (
      !rawKey ||
      rawKey === "" ||
      rawKey === "your_testnet_private_key_here" ||
      rawKey === "your_testnet_private_key_without_0x"
    ) {
      console.error("❌ Pre-deployment error: Missing or unconfigured SEPOLIA_PRIVATE_KEY.");
      console.error("💡 To deploy to Sepolia, set SEPOLIA_PRIVATE_KEY in your .env file:");
      console.error('   SEPOLIA_PRIVATE_KEY="<your-testnet-private-key>"');
      console.error("   Note: dotenv.config() loads .env from your working directory by default.");
      console.error("   If working in contracts/: set in contracts/.env");
      console.error("   If working in project root: set in .env");
      throw new Error("Pre-deployment check failed: SEPOLIA_PRIVATE_KEY is missing or unconfigured.");
    }
  }

  // 3. Pre-deployment check: Validate deployer account availability
  const signers = await ethers.getSigners();
  if (!signers || signers.length === 0 || !signers[0]) {
    console.error(`❌ Pre-deployment error: No deployer account available for network '${networkName}'.`);
    if (networkName === "sepolia") {
      console.error("💡 Please verify that SEPOLIA_PRIVATE_KEY is set in your .env file");
      console.error("   (contracts/.env when in contracts/, or .env when in project root).");
    } else {
      console.error("💡 For local networks, ensure your local node is running or use the in-memory hardhat network.");
    }
    throw new Error(`Deployment aborted: No deployer account configured for network '${networkName}'.`);
  }
  const deployer = signers[0];
  console.log(`👤 Deployer Address:     ${deployer.address}`);

  // 4. Pre-deployment check: Verify chain ID (must be exactly 11155111 for Sepolia)
  const networkData = await ethers.provider.getNetwork();
  const connectedChainId = networkData.chainId;
  console.log(`🔗 Connected Chain ID:   ${connectedChainId.toString()}`);

  if (networkName === "sepolia") {
    const EXPECTED_SEPOLIA_CHAIN_ID = 11155111n;
    if (connectedChainId !== EXPECTED_SEPOLIA_CHAIN_ID) {
      console.error(
        `❌ Chain ID mismatch! Expected Sepolia chain ID ${EXPECTED_SEPOLIA_CHAIN_ID}, but connected RPC returned chain ID ${connectedChainId}.`
      );
      throw new Error(
        `Chain ID verification failed: Expected ${EXPECTED_SEPOLIA_CHAIN_ID} for Sepolia, got ${connectedChainId}. Deployment aborted for safety.`
      );
    }
    console.log(`✅ Chain ID verified: Sepolia (${EXPECTED_SEPOLIA_CHAIN_ID})`);
  }

  // 5. Pre-deployment check: Gas estimation and deployer balance sufficiency
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`💰 Deployer Balance:     ${ethers.formatEther(balance)} ETH`);

  const CarbonQuestRegistryFactory = await ethers.getContractFactory("CarbonQuestRegistry", deployer);
  const deployTx = await CarbonQuestRegistryFactory.getDeployTransaction();
  const estimatedGas = await ethers.provider.estimateGas(deployTx);

  const feeData = await ethers.provider.getFeeData();
  const gasPrice = feeData.maxFeePerGas ?? feeData.gasPrice ?? ethers.parseUnits("30", "gwei");

  // Include 20% safety margin on estimated gas units for network fluctuation
  const bufferedGas = (estimatedGas * 120n) / 100n;
  const estimatedDeploymentCost = bufferedGas * gasPrice;

  console.log(`⛽ Estimated Gas:        ${estimatedGas.toString()} units (+20% buffer: ${bufferedGas.toString()})`);
  console.log(`📊 Current Gas Price:    ${ethers.formatUnits(gasPrice, "gwei")} gwei`);
  console.log(`💵 Estimated Cost:       ${ethers.formatEther(estimatedDeploymentCost)} ETH`);

  if (balance < estimatedDeploymentCost) {
    console.error("❌ Pre-deployment error: Insufficient funds for deployment.");
    console.error(`   Required:  ~${ethers.formatEther(estimatedDeploymentCost)} ETH (estimated gas + 20% safety margin)`);
    console.error(`   Available:  ${ethers.formatEther(balance)} ETH`);
    console.error(`   Deficit:   ~${ethers.formatEther(estimatedDeploymentCost - balance)} ETH`);
    if (networkName === "sepolia") {
      console.error(`💡 Please fund deployer address ${deployer.address} with Sepolia ETH using a testnet faucet.`);
    }
    throw new Error(
      `Deployer balance (${ethers.formatEther(balance)} ETH) is insufficient for estimated deployment cost (~${ethers.formatEther(estimatedDeploymentCost)} ETH).`
    );
  }
  console.log(`✅ Balance verified: Sufficient funds available.`);

  // 6. Deploy contract
  console.log("\n📦 Deploying CarbonQuestRegistry contract...");

  const registry = await CarbonQuestRegistryFactory.deploy();
  await registry.waitForDeployment();
  const contractAddress = await registry.getAddress();
  const deployTxResponse = registry.deploymentTransaction();

  console.log(`✅ CarbonQuestRegistry deployed successfully!`);
  console.log(`📍 Contract Address:     ${contractAddress}`);
  if (deployTxResponse) {
    console.log(`🔗 Transaction Hash:     ${deployTxResponse.hash}`);
  }

  // Retrieve default admin role
  const adminRole = await registry.DEFAULT_ADMIN_ROLE();
  const isAdmin = await registry.hasRole(adminRole, deployer.address);
  console.log(`🛡️  Deployer is Administrator: ${isAdmin}`);

  // 7. Save deployment artifact with embedded ABI to project-root/contracts/deployments/<network>.json
  const deploymentsDir = path.join(contractsDir, "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  // Extract ABI directly from compiled contract interface
  const contractAbi = JSON.parse(CarbonQuestRegistryFactory.interface.formatJson());

  // 8. Save standalone ABI to project-root/contracts/abi/CarbonQuestRegistry.json
  const abiDir = path.join(contractsDir, "abi");
  if (!fs.existsSync(abiDir)) {
    fs.mkdirSync(abiDir, { recursive: true });
  }
  const standaloneAbiPath = path.join(abiDir, "CarbonQuestRegistry.json");
  fs.writeFileSync(standaloneAbiPath, JSON.stringify(contractAbi, null, 2));

  const deploymentData = {
    network: networkName,
    chainId: connectedChainId.toString(),
    contractAddress,
    deployerAddress: deployer.address,
    transactionHash: deployTxResponse?.hash || null,
    blockNumber: await ethers.provider.getBlockNumber(),
    deployedAt: new Date().toISOString(),
    abi: contractAbi,
  };

  const deploymentFilePath = path.join(deploymentsDir, `${networkName}.json`);
  fs.writeFileSync(deploymentFilePath, JSON.stringify(deploymentData, null, 2));

  // 9. Derive Hardhat artifact path directly from Hardhat configuration (hre.config.paths.artifacts)
  const hardhatArtifactPath = path.join(
    hre.config.paths.artifacts,
    "contracts",
    "CarbonQuestRegistry.sol",
    "CarbonQuestRegistry.json"
  );
  const relativeHardhatArtifactPath = path.relative(projectRoot, hardhatArtifactPath);

  console.log(`\n💾 Deployment JSON saved to:`);
  console.log(`   Relative: contracts/deployments/${networkName}.json`);
  console.log(`   Absolute: ${deploymentFilePath}`);
  console.log(`📄 Standalone ABI saved to:`);
  console.log(`   Relative: contracts/abi/CarbonQuestRegistry.json`);
  console.log(`   Absolute: ${standaloneAbiPath}`);
  console.log(`📄 Hardhat Artifact (configured paths.artifacts):`);
  console.log(`   Relative: ${relativeHardhatArtifactPath}`);
  console.log(`   Absolute: ${hardhatArtifactPath}`);

  console.log("\n==================================================");
  console.log("Next Steps:");
  console.log(`1. To authorize a verifier on this contract:`);
  console.log(`   await registry.authorizeVerifier("<VERIFIER_WALLET_ADDRESS>")`);
  if (networkName === "sepolia") {
    console.log(`2. Verify on Etherscan:`);
    console.log(`   npx hardhat verify --network sepolia ${contractAddress}`);
  }
  console.log("==================================================");
}

main().catch((error) => {
  console.error("\n❌ Deployment failed:", error.message || error);
  process.exitCode = 1;
});
