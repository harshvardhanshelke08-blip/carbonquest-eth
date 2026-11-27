/**
 * CarbonQuest Navigation Types
 * Maps screen routes and navigation structures for Expo Router.
 */

export type TabParamList = {
  index: undefined;      // Main dashboard / entry screen
  impact: undefined;     // Environmental impact metrics & tracking
  wallet: undefined;     // Web3 Ethereum wallet integration (upcoming)
  profile: undefined;    // User settings and verified credentials
};

export type RootStackParamList = {
  '(tabs)': undefined;
  '+not-found': undefined;
};
