
import React, { useEffect, useRef, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { navigationRef } from "./RootNavigation";
import * as Notifications from "expo-notifications";

import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { useAuth } from "../context/AuthContext";
import MainTabs from "../navigation/MainTabs";

import PrivacyPolicyScreen from "../screens/settings/PrivacyPolicyScreen";
import NotificationsScreen from "../screens/notifications/NotificationsScreen";
/* import RateUsScreen from "../components/RateUsScreen"; */
import LoginScreen from "../screens/auth/LoginScreen";
import RegisterScreen from "../screens/auth/RegisterScreen";
import MyProductsScreen from "../screens/profile/MyProductsScreen";
import MyProductDetailsScreen from "../screens/profile/MyProductDetailsScreen";
import NearbyScreen from "../screens/products/NearbyScreen";
import SettingsScreen from "../screens/settings/SettingsScreen";
import CategoryProductsScreen from "../screens/products/CategoryProductsScreen";
import ProductDetailsScreen from "../screens/products/ProductDetailsScreen";
import WelcomeScreen from "../screens/auth/Welcomscreens";
import ChatListScreen from "../screens/chat/ChatListScreen";
import ChatScreen from "../screens/chat/ChatScreen";
import ProfileScreen from "../screens/profile/ProfileScreen";
import FloatingChatButton from "../components/FloatingChatButton";
import PublicProfileScreen from "../screens/profile/PublicProfileScreen";

const Stack = createNativeStackNavigator();


export { navigationRef };
// Deep Linking configuration
// Deep Linking configuration
const linking = {
  prefixes: [
    "souma://",
  ],
  config: {
    screens: {
      PublicProfile: {
        path: "u/:userId",
        parse: {
          userId: (userId) => String(userId),
        },
      },

      ProductDetails: {
        path: "product/:productId",
        parse: {
          productId: (productId) => String(productId),
        },
      },
    },
  },
};

/* AUTH STACK */

const AuthStack = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />

      {/* Public profile accessible without login */}
      <Stack.Screen
        name="PublicProfile"
        component={PublicProfileScreen}
      />
    </Stack.Navigator>
  );
};

/* APP STACK */

const AppStack = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs" component={MainTabs} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen
        name="PublicProfile"
        component={PublicProfileScreen}
      />

      <Stack.Screen name="MyProducts" component={MyProductsScreen} />
      <Stack.Screen
        name="MyProductDetails"
        component={MyProductDetailsScreen}
      />
      <Stack.Screen
        name="ProductDetails"
        component={ProductDetailsScreen}
      />
      <Stack.Screen
        name="CategoryProducts"
        component={CategoryProductsScreen}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
      />
      <Stack.Screen name="Nearby" component={NearbyScreen} />
      {/* <Stack.Screen name="CTA" component={RateUsScreen} /> */}
      <Stack.Screen name="ChatList" component={ChatListScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyScreen}
      />
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  );
};

/* APP NAVIGATOR */

export default function AppNavigator() {
  const { user, loading } = useAuth();
const [pendingNotification, setPendingNotification] = useState(null);
const [navigationReady, setNavigationReady] = useState(false);
const handledResponses = useRef(new Set());


useEffect(() => {
  const handleNotificationResponse = (response) => {
    const notification = response?.notification;
    const data = notification?.request?.content?.data;

    if (!data) return;

    const responseId =
      notification.request.identifier ||
      JSON.stringify(data);

    // Prevent handling the same notification twice
    if (handledResponses.current.has(responseId)) {
      return;
    }

    handledResponses.current.add(responseId);

console.log("🔔 Notification tapped:", data);

setPendingNotification({
  ...data,
  _responseId: responseId,
});
  };

  // Listen when user taps a notification
  const subscription =
    Notifications.addNotificationResponseReceivedListener(
      handleNotificationResponse
    );

  // Check if app was opened from a notification
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (response) {
        handleNotificationResponse(response);
      }
    })
    .catch((error) => {
      console.log("Notification response error:", error);
    });

  return () => {
    subscription.remove();
  };
}, []);

useEffect(() => {
  if (loading || !user || !pendingNotification) {
    return;
  }

  if (!navigationReady || !navigationRef.isReady()) {
    return;
  }

  const type = String(
    pendingNotification.type || ""
  ).toLowerCase();

  // CHAT MESSAGE
  if (type === "chat_message") {
    const conversationId =
      pendingNotification.conversation_id;

    if (!conversationId) {
      console.log("❌ Missing conversation_id");
      return;
    }

    console.log(
      "➡️ Navigating to Chat:",
      conversationId
    );

    navigationRef.navigate("Chat", {
      conversationId: String(conversationId),
    });

    setPendingNotification(null);

    Notifications.clearLastNotificationResponseAsync().catch(
      (error) =>
        console.log("Clear notification response error:", error)
    );

    return;
  }

  // PRODUCT LIKE
  const productId =
    pendingNotification.product_id ??
    pendingNotification.product?.id;

  if (
    productId &&
    (type.includes("like") ||
      pendingNotification.screen === "ProductDetails")
  ) {
    console.log(
      "➡️ Navigating to ProductDetails:",
      productId
    );

    navigationRef.navigate("ProductDetails", {
      productId: String(productId),
    });

    setPendingNotification(null);

    Notifications.clearLastNotificationResponseAsync().catch(
      (error) =>
        console.log("Clear notification response error:", error)
    );
  }
}, [user, loading, pendingNotification, navigationReady]);

  if (loading) {
    return null;
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
       onReady={() => setNavigationReady(true)}
    >
      {user ? <AppStack /> : <AuthStack />}

      {user && <FloatingChatButton />}
    </NavigationContainer>
  );
}
