
import { navigationRef } from "../navigation/RootNavigation";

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

  "product-details": {
    type: "stack",
    screen: "ProductDetails",
  },
  "category-products": {
    type: "stack",
    screen: "CategoryProducts",
  },
  "my-products": {
    type: "stack",
    screen: "MyProducts",
  },
  "my-product-details": {
    type: "stack",
    screen: "MyProductDetails",
  },
  notifications: {
    type: "stack",
    screen: "Notifications",
  },
  "public-profile": {
    type: "stack",
    screen: "PublicProfile",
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
  chat: {
    type: "stack",
    screen: "Chat",
  },
};

export const navigateFromSlider = (slide) => {
  if (!slide?.route) return false;

  const destination = SLIDER_ROUTES[slide.route];

  if (!destination) {
    console.warn("Unknown slider route:", slide.route);
    return false;
  }

  if (!navigationRef.isReady()) {
    console.warn("Navigation is not ready");
    return false;
  }

  const params = slide.routeParams || {};

  if (destination.type === "tab") {
    navigationRef.navigate("MainTabs", {
      screen: destination.screen,
      params,
    });

    return true;
  }

  navigationRef.navigate(destination.screen, params);

  return true;
};
