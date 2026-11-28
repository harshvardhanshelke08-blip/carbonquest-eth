/**
 * CarbonQuest Root Layout
 * Wraps the app in SafeAreaProvider, ThemeProvider, AuthProvider, WalletProvider, and ActivitiesProvider.
 */

// 1. Critical Web3 Polyfills (must execute before any Web3 code)
import '../services/polyfills';

import React from 'react';
import { Stack } from 'expo-router';
import { useRouter, usePathname } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/hooks/useTheme';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { WalletProvider } from '@/hooks/useWallet';
import { ActivitiesProvider } from '@/hooks/useActivities';

/** Handles redirect to /login when no authenticated session exists. */
function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoadingAuth } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    // Don't redirect while the session is still being restored from storage,
    // and don't redirect if we're already on the login or register screens.
    const isAuthScreen = pathname === '/login' || pathname === '/register';
    if (!isLoadingAuth && !user && !isAuthScreen) {
      router.replace('/login');
    }
  }, [isLoadingAuth, user, pathname]);

  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider initialMode="dark">
        <AuthProvider>
          <WalletProvider>
            <ActivitiesProvider>
              <AuthGuard>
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
              </AuthGuard>
            </ActivitiesProvider>
          </WalletProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
