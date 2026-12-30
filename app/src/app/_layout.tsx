import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useUserStore } from '@/store';
import { darkColors, lightColors } from '@/theme/tokens';
import { AppDialog } from '@/components/ui/AppDialog';
import '@/global.css';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const isDarkMode = useUserStore((s) => s.isDarkMode);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.body.style.backgroundColor = isDarkMode ? darkColors.paper : lightColors.paper;
    }
  }, [isDarkMode]);

  const baseTheme = isDarkMode ? DarkTheme : DefaultTheme;
  const customTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      background: isDarkMode ? darkColors.paper : lightColors.paper,
      card: isDarkMode ? darkColors.surfaceStrong : lightColors.surfaceStrong,
      text: isDarkMode ? darkColors.ink : lightColors.ink,
      border: isDarkMode ? darkColors.line : lightColors.line,
      primary: isDarkMode ? darkColors.signal : lightColors.signal,
    },
  };

  return (
    <ThemeProvider value={customTheme}>
      <View style={{ flex: 1, backgroundColor: isDarkMode ? darkColors.paper : lightColors.paper }}>
        <StatusBar style={isDarkMode ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: 'transparent' },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="auth" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen name="sent-messages" options={{ headerShown: false }} />
          <Stack.Screen name="guided-demo" options={{ headerShown: false }} />
        </Stack>
        <AppDialog />
      </View>
    </ThemeProvider>
  );
}
