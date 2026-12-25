import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "./src/context/AuthContext";
import { ThemeProvider } from "./src/context/ThemeContext";
import { NotificationProvider } from "./src/context/NotificationContext";
import AppNavigator from "./src/navigation/AppNavigator";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";

SplashScreen.preventAutoHideAsync();
import "./src/i18n";

export default function App() {
   const [fontsLoaded] = useFonts({
    Regular: require("./assets/fonts/PlusJakartaSans-Regular.ttf"),
    Medium: require("./assets/fonts/PlusJakartaSans-Medium.ttf"),
    SemiBold: require("./assets/fonts/PlusJakartaSans-SemiBold.ttf"),
    Bold: require("./assets/fonts/PlusJakartaSans-Bold.ttf"),
    Bolder: require("./assets/fonts/Boldonse-Regular.ttf"),
    font1: require("./assets/fonts/Boldonse-Regular.ttf"),
    font2: require("./assets/fonts/HighlandGothicFLF-Bold.ttf"),
    gbold: require("./assets/fonts/grotest/SpaceGrotesk-Bold.ttf"),
  });
  if (!fontsLoaded) return null;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider>
          <NotificationProvider>
            <AppNavigator />
          </NotificationProvider>
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}