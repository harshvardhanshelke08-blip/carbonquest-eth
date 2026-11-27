/**
 * Global Web3 and React Native Polyfills for CarbonQuest
 * Must be imported at the root application entry point before any Web3 or MetaMask code executes.
 */

import 'react-native-get-random-values';
import { Buffer } from 'buffer';

if (typeof global !== 'undefined' && typeof (global as any).Buffer === 'undefined') {
  (global as any).Buffer = Buffer;
}
