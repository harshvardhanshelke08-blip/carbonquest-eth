/**
 * CarbonQuest Service Architecture Types
 * Standard service response contracts for future milestones (Web3, IPFS, etc.)
 */

export interface ServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}
