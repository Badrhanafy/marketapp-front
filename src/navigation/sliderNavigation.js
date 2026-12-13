
import { navigationRef } from "./RootNavigation";

const SLIDER_ROUTES = {
  home: {
    type: "tab",
    screen: "Home",
  },
  products: {
    type: "tab",
    screen: "Products",
  },
  create: {
    type: "tab",
    screen: "Create",
  },
  nearby: {
    type: "tab",
    screen: "Nearby",
  },
  profile: {
    type: "tab",
    screen: "Profile",
  },

  "my-products": {
    type: "stack",
    screen: "MyProducts",
  },
  notifications: {
    type: "stack",
    screen: "Notifications",
  },
  settings: {
    type: "stack",
    screen: "Settings",
  },
  "privacy-policy": {
    type: "stack",
    screen: "PrivacyPolicy",
  },
  "chat-list": {
    type: "stack",
    screen: "ChatList",
  },
};

export const navigateFromSlider = (slide) => {
  const routeKey = slide?.route;

  if (!routeKey) return false;

  const destination = SLIDER_ROUTES[routeKey];

  if (!destination) {
    console.warn("Unknown slider route:", routeKey);
    return false;
  }

  if (!navigationRef.isReady()) {
    console.warn("Navigation is not ready yet");
    return false;
  }

  if (destination.type === "tab") {
    navigationRef.navigate("MainTabs", {
      screen: destination.screen,
    });

    return true;
  }

  navigationRef.navigate(destination.screen);

  return true;
};
