
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";

// كيفاش تظهر الإشعارات والتطبيق مفتوح
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});
let cachedPushToken = null;

export const getCachedPushToken = () => cachedPushToken;
export const getPushToken = async () => {
  try {
    // Push Notifications خاصها جهاز حقيقي
    if (!Device.isDevice) {
      console.log("Push notifications require a physical device.");
      return null;
    }

    // Android notification channel
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        sound: "default",
      });
    }

    // Check permissions
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();

    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } =
        await Notifications.requestPermissionsAsync();

      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log("Notification permission not granted.");
      return null;
    }

    // EAS Project ID
    const projectId =
      Constants.easConfig?.projectId ||
      Constants.expoConfig?.extra?.eas?.projectId;

    if (!projectId) {
      throw new Error("EAS Project ID not found.");
    }

   const pushToken = await Notifications.getExpoPushTokenAsync({
  projectId,
});

cachedPushToken = pushToken.data;

console.log("🔔 Expo Push Token:", cachedPushToken);

return cachedPushToken;

  } catch (error) {
    console.log(
      "❌ PUSH TOKEN ERROR:",
      error.message || error
    );

    return null;
  }
};
