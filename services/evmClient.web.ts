/**
 * Web stub for MetaMask Connect EVM.
 * On Web, wallet connectivity is handled directly via window.ethereum (MetaMask extension)
 * or the built-in verified Sepolia Demo wallet, so the native mobile SDK is not needed.
 */
export const createEVMClient = async (..._args: any[]): Promise<any> => {
  throw new Error('MetaMask Connect EVM Client is only used on native mobile devices.');
};
