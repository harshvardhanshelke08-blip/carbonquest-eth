/**
 * CarbonQuest Root Layout
 * Wraps the app in SafeAreaProvider, ThemeProvider, AuthProvider, WalletProvider, and ActivitiesProvider.
 */

// 1. Critical Web3 Polyfills (must execute before any Web3 code)
import '../services/polyfills';

import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/hooks/useTheme';
import { AuthProvider } from '@/hooks/useAuth';
import { WalletProvider } from '@/hooks/useWallet';
import { ActivitiesProvider } from '@/hooks/useActivities';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider initialMode="dark">
        <AuthProvider>
          <WalletProvider>
            <ActivitiesProvider>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                  name="login"
                  options={{
                    presentation: 'modal',
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="register"
                  options={{
                    presentation: 'card',
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="submit-activity"
                  options={{
                    presentation: 'modal',
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="verifier-portal"
                  options={{
                    presentation: 'card',
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="admin-portal"
                  options={{
                    presentation: 'card',
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="+not-found"
                  options={{
                    title: 'Not Found',
                    presentation: 'modal',
                  }}
                />
              </Stack>
            </ActivitiesProvider>
          </WalletProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
