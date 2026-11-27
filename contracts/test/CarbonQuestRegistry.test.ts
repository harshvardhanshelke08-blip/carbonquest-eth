import { expect } from "chai";
import { ethers } from "hardhat";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { CarbonQuestRegistry } from "../typechain-types";
import {
  hashEvidenceBytes,
  hashActivityId,
  hashCategory,
  verifyEvidenceIntegrity,
} from "../utils/evidenceHasher";

describe("CarbonQuestRegistry Smart Contract", function () {
  let registry: CarbonQuestRegistry;
  let admin: HardhatEthersSigner;
  let verifier1: HardhatEthersSigner;
  let verifier2: HardhatEthersSigner;
  let unauthorizedUser: HardhatEthersSigner;

  // Sample test data
  const sampleEvidenceBytes = Buffer.from(
    "PNG_RAW_BINARY_DATA_TREE_PLANTING_GPS_TAGGED_EVIDENCE_SAMPLE_BYTES_2026"
  );
  let sampleEvidenceHash: string;
  let sampleActivityId: string;
  let sampleCategoryHash: string;

  before(async function () {
    sampleEvidenceHash = hashEvidenceBytes(sampleEvidenceBytes);
    sampleActivityId = hashActivityId("act-uuid-test-001");
    sampleCategoryHash = hashCategory("tree_plantation");
  });

  beforeEach(async function () {
    [admin, verifier1, verifier2, unauthorizedUser] = await ethers.getSigners();

    const CarbonQuestRegistryFactory = await ethers.getContractFactory("CarbonQuestRegistry");
    registry = await CarbonQuestRegistryFactory.deploy();
    await registry.waitForDeployment();
  });

  // =========================================================================
  // 1. CONTRACT DEPLOYMENT
  // =========================================================================
  describe("1. Contract Deployment & Roles", function () {
    it("should assign DEFAULT_ADMIN_ROLE to the deployer address", async function () {
      const defaultAdminRole = await registry.DEFAULT_ADMIN_ROLE();
      expect(await registry.hasRole(defaultAdminRole, admin.address)).to.be.true;
    });

    it("should not grant VERIFIER_ROLE to deployer by default", async function () {
      expect(await registry.isVerifier(admin.address)).to.be.false;
    });

    it("should start with 0 total registered activities", async function () {
      expect(await registry.getTotalActivitiesCount()).to.equal(0);
    });
  });

  // =========================================================================
  // 2. ADMINISTRATOR PERMISSIONS & VERIFIER MANAGEMENT
  // =========================================================================
  describe("2. Administrator Permissions & Verifier Management", function () {
    it("should allow administrator to authorize a verifier", async function () {
      await expect(registry.connect(admin).authorizeVerifier(verifier1.address))
        .to.emit(registry, "VerifierAuthorized")
        .withArgs(verifier1.address, admin.address);

      expect(await registry.isVerifier(verifier1.address)).to.be.true;
    });

    it("should reject duplicate authorization of an already authorized verifier", async function () {
      await registry.connect(admin).authorizeVerifier(verifier1.address);
      expect(await registry.isVerifier(verifier1.address)).to.be.true;

      // Duplicate authorization must revert and prevent redundant event emission
      await expect(
        registry.connect(admin).authorizeVerifier(verifier1.address)
      )
        .to.be.revertedWithCustomError(registry, "VerifierAlreadyAuthorized")
        .withArgs(verifier1.address);
    });

    it("should reject verifier authorization from unauthorized caller", async function () {
      await expect(
        registry.connect(unauthorizedUser).authorizeVerifier(verifier1.address)
      ).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");
    });

    it("should reject authorization of zero address", async function () {
      await expect(
        registry.connect(admin).authorizeVerifier(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(registry, "ZeroAddressVerifier");
    });

    it("should allow administrator to revoke an authorized verifier", async function () {
      // Authorize first
      await registry.connect(admin).authorizeVerifier(verifier1.address);
      expect(await registry.isVerifier(verifier1.address)).to.be.true;

      // Revoke
      await expect(registry.connect(admin).revokeVerifier(verifier1.address))
        .to.emit(registry, "VerifierRevoked")
        .withArgs(verifier1.address, admin.address);

      expect(await registry.isVerifier(verifier1.address)).to.be.false;
    });

    it("should reject revoking an address that is not currently an authorized verifier", async function () {
      expect(await registry.isVerifier(unauthorizedUser.address)).to.be.false;

      // Non-verifier revocation must revert and prevent redundant event emission
      await expect(
        registry.connect(admin).revokeVerifier(unauthorizedUser.address)
      )
        .to.be.revertedWithCustomError(registry, "VerifierNotAuthorized")
        .withArgs(unauthorizedUser.address);
    });

    it("should reject revoking an already revoked verifier", async function () {
      await registry.connect(admin).authorizeVerifier(verifier1.address);
      await registry.connect(admin).revokeVerifier(verifier1.address);

      // Attempting to revoke again must revert
      await expect(
        registry.connect(admin).revokeVerifier(verifier1.address)
      )
        .to.be.revertedWithCustomError(registry, "VerifierNotAuthorized")
        .withArgs(verifier1.address);
    });

    it("should reject revocation of zero address", async function () {
      await expect(
        registry.connect(admin).revokeVerifier(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(registry, "ZeroAddressVerifier");
    });

    it("should reject verifier revocation from unauthorized caller", async function () {
      await registry.connect(admin).authorizeVerifier(verifier1.address);

      await expect(
        registry.connect(unauthorizedUser).revokeVerifier(verifier1.address)
      ).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");
    });
  });

  // =========================================================================
  // 3. ACTIVITY REGISTRATION
  // =========================================================================
  describe("3. Recording Approved Environmental Activities", function () {
    beforeEach(async function () {
      // Authorize verifier1 for registration tests
      await registry.connect(admin).authorizeVerifier(verifier1.address);
    });

    it("should allow an authorized verifier to record an approved activity", async function () {
      const tx = await registry
        .connect(verifier1)
        .recordApprovedActivity(sampleActivityId, sampleEvidenceHash, sampleCategoryHash);

      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt!.blockNumber);

      await expect(tx)
        .to.emit(registry, "ActivityRecorded")
        .withArgs(
          sampleActivityId,
          sampleEvidenceHash,
          verifier1.address,
          sampleCategoryHash,
          block!.timestamp
        );

      expect(await registry.isActivityRegistered(sampleActivityId)).to.be.true;
      expect(await registry.isActivityApproved(sampleActivityId)).to.be.true;
      expect(await registry.getTotalActivitiesCount()).to.equal(1);
      expect(await registry.getActivityIdAtIndex(0)).to.equal(sampleActivityId);
    });

    it("should reject activity recording from an unauthorized address", async function () {
      await expect(
        registry
          .connect(unauthorizedUser)
          .recordApprovedActivity(sampleActivityId, sampleEvidenceHash, sampleCategoryHash)
      ).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");
    });

    it("should reject activity recording from a revoked verifier", async function () {
      await registry.connect(admin).revokeVerifier(verifier1.address);

      await expect(
        registry
          .connect(verifier1)
          .recordApprovedActivity(sampleActivityId, sampleEvidenceHash, sampleCategoryHash)
      ).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");
    });

    it("should reject duplicate activity registration", async function () {
      await registry
        .connect(verifier1)
        .recordApprovedActivity(sampleActivityId, sampleEvidenceHash, sampleCategoryHash);

      // Attempt second registration with same activityId
      await expect(
        registry
          .connect(verifier1)
          .recordApprovedActivity(sampleActivityId, sampleEvidenceHash, sampleCategoryHash)
      ).to.be.revertedWithCustomError(registry, "ActivityAlreadyRegistered")
        .withArgs(sampleActivityId);
    });

    it("should reject registration with empty (zero) activityId", async function () {
      await expect(
        registry
          .connect(verifier1)
          .recordApprovedActivity(ethers.ZeroHash, sampleEvidenceHash, sampleCategoryHash)
      ).to.be.revertedWithCustomError(registry, "InvalidActivityId");
    });

    it("should reject registration with empty (zero) evidenceHash", async function () {
      await expect(
        registry
          .connect(verifier1)
          .recordApprovedActivity(sampleActivityId, ethers.ZeroHash, sampleCategoryHash)
      ).to.be.revertedWithCustomError(registry, "EmptyEvidenceHash");
    });

    it("should reject registration with empty (zero) categoryHash", async function () {
      await expect(
        registry
          .connect(verifier1)
          .recordApprovedActivity(sampleActivityId, sampleEvidenceHash, ethers.ZeroHash)
      ).to.be.revertedWithCustomError(registry, "EmptyCategoryHash");
    });
  });

  // =========================================================================
  // 4. ACTIVITY RECORD RETRIEVAL & VERIFIER AUDIT
  // =========================================================================
  describe("4. Record Retrieval & Audit Integrity", function () {
    beforeEach(async function () {
      await registry.connect(admin).authorizeVerifier(verifier1.address);
      await registry
        .connect(verifier1)
        .recordApprovedActivity(sampleActivityId, sampleEvidenceHash, sampleCategoryHash);
    });

    it("should retrieve the accurate on-chain record for a registered activity", async function () {
      const record = await registry.getActivityRecord(sampleActivityId);

      expect(record.activityId).to.equal(sampleActivityId);
      expect(record.evidenceHash).to.equal(sampleEvidenceHash);
      expect(record.categoryHash).to.equal(sampleCategoryHash);
      expect(record.verifier).to.equal(verifier1.address);
      expect(record.isApproved).to.be.true;
      expect(record.isRegistered).to.be.true;
      expect(record.timestamp).to.be.gt(0);
    });

    it("should record the exact verifier address who authorized the activity", async function () {
      const record = await registry.getActivityRecord(sampleActivityId);
      expect(record.verifier).to.equal(verifier1.address);
      expect(record.verifier).to.not.equal(admin.address);
    });

    it("should revert when querying an unregistered activity record", async function () {
      const nonExistentId = hashActivityId("act-non-existent-999");
      await expect(
        registry.getActivityRecord(nonExistentId)
      ).to.be.revertedWithCustomError(registry, "ActivityNotRegistered")
        .withArgs(nonExistentId);
    });
  });

  // =========================================================================
  // 5. ACTIVITY REVOCATION
  // =========================================================================
  describe("5. Controlled Approval Revocation", function () {
    const revocationReason = "Satellite audit detected sapling loss due to unmanaged drought";

    beforeEach(async function () {
      await registry.connect(admin).authorizeVerifier(verifier1.address);
      await registry
        .connect(verifier1)
        .recordApprovedActivity(sampleActivityId, sampleEvidenceHash, sampleCategoryHash);
    });

    it("should allow administrator to revoke an activity approval with reason", async function () {
      const tx = await registry
        .connect(admin)
        .revokeActivityApproval(sampleActivityId, revocationReason);

      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt!.blockNumber);

      await expect(tx)
        .to.emit(registry, "ActivityApprovalRevoked")
        .withArgs(sampleActivityId, admin.address, revocationReason, block!.timestamp);

      // Status updates
      expect(await registry.isActivityApproved(sampleActivityId)).to.be.false;
      // Record must still be registered (history preserved)
      expect(await registry.isActivityRegistered(sampleActivityId)).to.be.true;
    });

    it("should reject activity revocation with an empty reason string", async function () {
      await expect(
        registry.connect(admin).revokeActivityApproval(sampleActivityId, "")
      ).to.be.revertedWithCustomError(registry, "EmptyRevocationReason");
    });

    it("should reject activity revocation with a whitespace-only reason string", async function () {
      // Spaces only
      await expect(
        registry.connect(admin).revokeActivityApproval(sampleActivityId, "   ")
      ).to.be.revertedWithCustomError(registry, "EmptyRevocationReason");

      // Tabs, newlines, and spaces
      await expect(
        registry.connect(admin).revokeActivityApproval(sampleActivityId, "\t \n \r  \n  ")
      ).to.be.revertedWithCustomError(registry, "EmptyRevocationReason");
    });

    it("should preserve all original immutable registration details when approval is revoked", async function () {
      const recordBefore = await registry.getActivityRecord(sampleActivityId);

      await registry.connect(admin).revokeActivityApproval(sampleActivityId, revocationReason);

      const recordAfter = await registry.getActivityRecord(sampleActivityId);

      // Immutable registration details remain strictly identical
      expect(recordAfter.activityId).to.equal(recordBefore.activityId);
      expect(recordAfter.evidenceHash).to.equal(recordBefore.evidenceHash);
      expect(recordAfter.categoryHash).to.equal(recordBefore.categoryHash);
      expect(recordAfter.verifier).to.equal(recordBefore.verifier);
      expect(recordAfter.timestamp).to.equal(recordBefore.timestamp);
      expect(recordAfter.isRegistered).to.equal(recordBefore.isRegistered);
      expect(recordAfter.isRegistered).to.be.true;

      // Only isApproved changes from true to false
      expect(recordBefore.isApproved).to.be.true;
      expect(recordAfter.isApproved).to.be.false;
    });

    it("should reject activity revocation from a non-admin caller", async function () {
      await expect(
        registry
          .connect(verifier1)
          .revokeActivityApproval(sampleActivityId, revocationReason)
      ).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");

      await expect(
        registry
          .connect(unauthorizedUser)
          .revokeActivityApproval(sampleActivityId, revocationReason)
      ).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");
    });

    it("should reject revocation of an unregistered activity", async function () {
      const nonExistentId = hashActivityId("act-fake-000");

      await expect(
        registry.connect(admin).revokeActivityApproval(nonExistentId, revocationReason)
      ).to.be.revertedWithCustomError(registry, "ActivityNotRegistered")
        .withArgs(nonExistentId);
    });

    it("should reject double revocation of an already revoked activity", async function () {
      // First revocation succeeds
      await registry.connect(admin).revokeActivityApproval(sampleActivityId, revocationReason);

      // Second revocation attempt must revert
      await expect(
        registry.connect(admin).revokeActivityApproval(sampleActivityId, "Second attempt")
      ).to.be.revertedWithCustomError(registry, "ActivityAlreadyRevoked")
        .withArgs(sampleActivityId);
    });
  });

  // =========================================================================
  // 6. EVIDENCE HASHER UTILITY TESTS
  // =========================================================================
  describe("6. Cryptographic Evidence Hasher Utility", function () {
    it("should generate a consistent keccak256 hash from raw binary bytes", function () {
      const bytesA = Buffer.from("PHOTO_EVIDENCE_SAMPLE_A");
      const bytesB = Buffer.from("PHOTO_EVIDENCE_SAMPLE_A"); // Same content
      const bytesC = Buffer.from("PHOTO_EVIDENCE_SAMPLE_B"); // Different content

      const hashA = hashEvidenceBytes(bytesA);
      const hashB = hashEvidenceBytes(bytesB);
      const hashC = hashEvidenceBytes(bytesC);

      expect(hashA).to.equal(hashB);
      expect(hashA).to.not.equal(hashC);
      expect(hashA).to.match(/^0x[a-fA-F0-9]{64}$/);
    });

    it("should reject hashing of empty byte buffers", function () {
      const emptyBuffer = Buffer.alloc(0);
      expect(() => hashEvidenceBytes(emptyBuffer)).to.throw(
        "Cannot compute evidence hash: Buffer is empty or invalid."
      );
    });

    it("should verify candidate evidence bytes against stored on-chain hash", function () {
      const originalBytes = Buffer.from("HIGH_RESOLUTION_SOLAR_PANEL_PROOF");
      const onChainHash = hashEvidenceBytes(originalBytes);

      const validCandidate = Buffer.from("HIGH_RESOLUTION_SOLAR_PANEL_PROOF");
      const tamperedCandidate = Buffer.from("TAMPERED_SOLAR_PANEL_PROOF");

      expect(verifyEvidenceIntegrity(validCandidate, onChainHash)).to.be.true;
      expect(verifyEvidenceIntegrity(tamperedCandidate, onChainHash)).to.be.false;
    });

    it("should compute deterministic bytes32 hashes for UUIDs and categories", function () {
      const actHash1 = hashActivityId("9238a983-be95-4b56-a8b8-89ebcbbe638f");
      const actHash2 = hashActivityId("9238a983-be95-4b56-a8b8-89ebcbbe638f");
      const catHash = hashCategory("plastic_cleanup");

      expect(actHash1).to.equal(actHash2);
      expect(actHash1).to.match(/^0x[a-fA-F0-9]{64}$/);
      expect(catHash).to.match(/^0x[a-fA-F0-9]{64}$/);
    });
  });
});
