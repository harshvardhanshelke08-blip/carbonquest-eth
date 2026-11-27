// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title CarbonQuestRegistry
 * @dev Publicly verifiable on-chain registry for approved environmental activities.
 *
 * Implements role-based access control (RBAC) where:
 * - Contract deployer receives DEFAULT_ADMIN_ROLE to manage verifier authorizations.
 * - Only addresses granted VERIFIER_ROLE can record approved environmental actions.
 * - Original registration details (activityId, evidenceHash, categoryHash, verifier address,
 *   and registration timestamp) remain permanently immutable once recorded.
 * - The approval state (isApproved) can change from true to false through controlled
 *   administrator revocation, with all original registration details preserved.
 *
 * NOTE: Personal identifying information (PII) is NEVER stored on-chain.
 * All on-chain records reference cryptographic hashes (bytes32).
 */
contract CarbonQuestRegistry is AccessControl {
    /// @notice Role identifier for authorized environmental registry verifiers
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");

    /// @notice On-chain verification record for an environmental activity
    /// @dev Original registration details (activityId, evidenceHash, categoryHash, verifier,
    ///      timestamp, isRegistered) remain permanently immutable once recorded.
    ///      Only `isApproved` can change from true to false through controlled revocation.
    struct ActivityRecord {
        bytes32 activityId;      // Immutable: Keccak256 hash of activity UUID (never modified)
        bytes32 evidenceHash;    // Immutable: Keccak256 hash of raw evidence file bytes (never modified)
        bytes32 categoryHash;    // Immutable: Keccak256 hash of environmental activity category (never modified)
        address verifier;        // Immutable: Auditor wallet address who recorded the approval (never modified)
        uint256 timestamp;       // Immutable: Block timestamp of original on-chain registration (never modified)
        bool isApproved;         // Mutable: True if approved; transitions to false upon revocation
        bool isRegistered;       // Immutable: Permanently true once registered (never modified)
    }

    /// @dev Mapping from activityId to on-chain ActivityRecord
    mapping(bytes32 => ActivityRecord) private _activities;

    /// @dev Enumerable list of all registered activity IDs
    bytes32[] private _activityIds;

    // --- Custom Errors (Gas-efficient and descriptive) ---
    error InvalidActivityId();
    error EmptyEvidenceHash();
    error EmptyCategoryHash();
    error ActivityAlreadyRegistered(bytes32 activityId);
    error ActivityNotRegistered(bytes32 activityId);
    error ActivityAlreadyRevoked(bytes32 activityId);
    error ZeroAddressVerifier();
    error VerifierAlreadyAuthorized(address verifier);
    error VerifierNotAuthorized(address verifier);
    error EmptyRevocationReason();

    // --- Events ---
    event VerifierAuthorized(address indexed verifier, address indexed authorizedBy);
    event VerifierRevoked(address indexed verifier, address indexed revokedBy);
    event ActivityRecorded(
        bytes32 indexed activityId,
        bytes32 indexed evidenceHash,
        address indexed verifier,
        bytes32 categoryHash,
        uint256 timestamp
    );
    event ActivityApprovalRevoked(
        bytes32 indexed activityId,
        address indexed revokedBy,
        string reason,
        uint256 timestamp
    );

    /**
     * @dev Initializes the registry. The deploying address is granted DEFAULT_ADMIN_ROLE.
     */
    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    // =========================================================================
    // VERIFIER MANAGEMENT (Admin Only)
    // =========================================================================

    /**
     * @notice Grants VERIFIER_ROLE to an auditor wallet address.
     * @dev Reverts if the address already possesses VERIFIER_ROLE to prevent duplicate authorization.
     *      Emits VerifierAuthorized only when the authorization state actually changes.
     * @param verifier The address authorized to record approved environmental activities.
     */
    function authorizeVerifier(address verifier) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (verifier == address(0)) revert ZeroAddressVerifier();
        if (hasRole(VERIFIER_ROLE, verifier)) revert VerifierAlreadyAuthorized(verifier);
        grantRole(VERIFIER_ROLE, verifier);
        emit VerifierAuthorized(verifier, msg.sender);
    }

    /**
     * @notice Revokes VERIFIER_ROLE from an auditor wallet address.
     * @dev Reverts if the address is not currently an authorized verifier.
     *      Emits VerifierRevoked only when the authorization state actually changes.
     * @param verifier The address whose authorization is revoked.
     */
    function revokeVerifier(address verifier) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (verifier == address(0)) revert ZeroAddressVerifier();
        if (!hasRole(VERIFIER_ROLE, verifier)) revert VerifierNotAuthorized(verifier);
        revokeRole(VERIFIER_ROLE, verifier);
        emit VerifierRevoked(verifier, msg.sender);
    }

    // =========================================================================
    // ACTIVITY RECORDING (Verifier Only)
    // =========================================================================

    /**
     * @notice Records an approved environmental activity on-chain.
     * @dev Only callable by an address possessing VERIFIER_ROLE.
     *      Applies Checks-Effects-Interactions and prevents duplicate entries.
     *      Once recorded, original activity details remain permanently immutable.
     * @param activityId Unique cryptographic identifier of the activity (e.g. UUID hash).
     * @param evidenceHash Keccak256 hash of the actual verification evidence file bytes.
     * @param categoryHash Keccak256 hash of the environmental activity category.
     */
    function recordApprovedActivity(
        bytes32 activityId,
        bytes32 evidenceHash,
        bytes32 categoryHash
    ) external onlyRole(VERIFIER_ROLE) {
        if (activityId == bytes32(0)) revert InvalidActivityId();
        if (evidenceHash == bytes32(0)) revert EmptyEvidenceHash();
        if (categoryHash == bytes32(0)) revert EmptyCategoryHash();
        if (_activities[activityId].isRegistered) revert ActivityAlreadyRegistered(activityId);

        _activities[activityId] = ActivityRecord({
            activityId: activityId,
            evidenceHash: evidenceHash,
            categoryHash: categoryHash,
            verifier: msg.sender,
            timestamp: block.timestamp,
            isApproved: true,
            isRegistered: true
        });

        _activityIds.push(activityId);

        emit ActivityRecorded(
            activityId,
            evidenceHash,
            msg.sender,
            categoryHash,
            block.timestamp
        );
    }

    // =========================================================================
    // REVOCATION (Admin Only)
    // =========================================================================

    /**
     * @notice Revokes an existing activity approval for compliance, dispute, or audit correction.
     * @dev Validates that the revocation reason is neither empty nor whitespace-only.
     *      Original registration details (activityId, evidenceHash, categoryHash, verifier,
     *      and timestamp) remain permanently unchanged in storage, while `isApproved` transitions
     *      from true to false to record the revocation transparently.
     * @param activityId Unique identifier of the activity to revoke.
     * @param reason Human-readable explanation of why approval was revoked. Must not be empty or whitespace-only.
     */
    function revokeActivityApproval(
        bytes32 activityId,
        string calldata reason
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _validateRevocationReason(reason);

        ActivityRecord storage record = _activities[activityId];

        if (!record.isRegistered) revert ActivityNotRegistered(activityId);
        if (!record.isApproved) revert ActivityAlreadyRevoked(activityId);

        record.isApproved = false;

        emit ActivityApprovalRevoked(
            activityId,
            msg.sender,
            reason,
            block.timestamp
        );
    }

    /**
     * @dev Validates that a revocation reason string is non-empty and contains at least one
     *      non-whitespace character. Rejects strings consisting exclusively of spaces (0x20),
     *      tabs (0x09), line feeds (0x0A), or carriage returns (0x0D).
     * @param reason The revocation explanation string to validate.
     */
    function _validateRevocationReason(string calldata reason) internal pure {
        bytes calldata reasonBytes = bytes(reason);
        uint256 len = reasonBytes.length;
        if (len == 0) revert EmptyRevocationReason();

        for (uint256 i = 0; i < len; i++) {
            bytes1 b = reasonBytes[i];
            if (b != 0x20 && b != 0x09 && b != 0x0a && b != 0x0d) {
                return;
            }
        }

        revert EmptyRevocationReason();
    }

    // =========================================================================
    // PUBLIC READ FUNCTIONS
    // =========================================================================

    /**
     * @notice Checks if an activity ID is registered in the on-chain ledger.
     * @param activityId The activity identifier to check.
     */
    function isActivityRegistered(bytes32 activityId) external view returns (bool) {
        return _activities[activityId].isRegistered;
    }

    /**
     * @notice Checks if an activity is registered and currently in an APPROVED state.
     * @param activityId The activity identifier to check.
     */
    function isActivityApproved(bytes32 activityId) external view returns (bool) {
        return _activities[activityId].isRegistered && _activities[activityId].isApproved;
    }

    /**
     * @notice Retrieves the full on-chain record of an activity.
     * @dev Returns the complete record: original immutable registration details (activityId,
     *      evidenceHash, categoryHash, verifier, timestamp, isRegistered) which remain unchanged,
     *      along with the current approval state (`isApproved`).
     * @param activityId The activity identifier to query.
     */
    function getActivityRecord(bytes32 activityId) external view returns (ActivityRecord memory) {
        if (!_activities[activityId].isRegistered) revert ActivityNotRegistered(activityId);
        return _activities[activityId];
    }

    /**
     * @notice Checks whether an address has active verifier authorization.
     * @param account Address to check.
     */
    function isVerifier(address account) external view returns (bool) {
        return hasRole(VERIFIER_ROLE, account);
    }

    /**
     * @notice Returns the total number of unique activities registered on-chain.
     */
    function getTotalActivitiesCount() external view returns (uint256) {
        return _activityIds.length;
    }

    /**
     * @notice Returns the activity ID at a specific index in the registry.
     * @param index Array index (0 to getTotalActivitiesCount() - 1).
     */
    function getActivityIdAtIndex(uint256 index) external view returns (bytes32) {
        require(index < _activityIds.length, "Index out of bounds");
        return _activityIds[index];
    }
}
