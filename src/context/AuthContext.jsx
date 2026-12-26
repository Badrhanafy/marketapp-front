
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { Platform } from "react-native";
import * as Device from "expo-device";

import { googleLogin as googleLoginApi } from "../api/auth";

import {
  login as loginApi,
  register as registerApi,
  getUser,
  logout as logoutApi,
} from "../api/auth";

import {
  registerDevice,
  unregisterDevice,
} from "../api/devices";

import {
  getPushToken,
  getCachedPushToken,
} from "../services/pushNotifications";

import {
  saveToken,
  getToken,
  removeToken,
} from "../storage/token";

const AuthContext = createContext(null);

GoogleSignin.configure({
  webClientId:
    "391894346267-379amr1i7ul0upupp3hchddtbm8vl7nr.apps.googleusercontent.com",
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // Track ongoing push registration
  let pushRegistrationPromise = null;

  /*
  |--------------------------------------------------------------------------
  | Register Push Device
  |--------------------------------------------------------------------------
  */

  const registerPushDevice = () => {
    pushRegistrationPromise = (async () => {
      try {
        const pushToken = await getPushToken();

        if (!pushToken) return;

        await registerDevice({
          expo_push_token: pushToken,
          platform: Platform.OS,
          device_name:
            Device.deviceName ||
            Device.modelName ||
            "Android Device",
        });

        console.log("✅ Push device registered successfully");
      } catch (error) {
        console.log(
          "❌ PUSH DEVICE REGISTRATION ERROR:",
          error.response?.data || error.message || error
        );
      }
    })();

    return pushRegistrationPromise;
  };

  /*
  |--------------------------------------------------------------------------
  | Google Login
  |--------------------------------------------------------------------------
  */

  const loginWithGoogle = async () => {
    try {
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });

      await GoogleSignin.signOut();

      const result = await GoogleSignin.signIn();
      const idToken = result.data?.idToken;

      if (!idToken) {
        throw new Error("Google ID Token not found.");
      }

      const data = await googleLoginApi(idToken);

      await saveToken(data.token);

      setToken(data.token);
      setUser(data.user);

      registerPushDevice();

      return data;
    } catch (error) {
      console.log(
        "❌ GOOGLE LOGIN ERROR:",
        error.response?.data || error.message || error
      );

      throw error;
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Login
  |--------------------------------------------------------------------------
  */

  const login = async (email, password) => {
    const data = await loginApi(email, password);

    await saveToken(data.token);

    setToken(data.token);
    setUser(data.user);

    registerPushDevice();

    return data;
  };

  /*
  |--------------------------------------------------------------------------
  | Register
  |--------------------------------------------------------------------------
  */

  const register = async (formData) => {
    const data = await registerApi(formData);

    if (data.token) {
      await saveToken(data.token);

      setToken(data.token);
      setUser(data.user);

      registerPushDevice();
    }

    return data;
  };

  /*
  |--------------------------------------------------------------------------
  | Update User
  |--------------------------------------------------------------------------
  */

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  /*
  |--------------------------------------------------------------------------
  | Logout
  |--------------------------------------------------------------------------
  */

  const logout = async () => {
    try {
      // Wait for registration if it is still running
      if (pushRegistrationPromise) {
        await pushRegistrationPromise;
      }

      // Unregister current device without requesting permission again
      const pushToken = getCachedPushToken();

      if (pushToken) {
        try {
          await unregisterDevice(pushToken);
          console.log("✅ Push device unregistered");
        } catch (error) {
          console.log(
            "❌ DEVICE UNREGISTER ERROR:",
            error.response?.data || error.message
          );
        }
      }

      if (token) {
        await logoutApi(token);
      }
    } catch (error) {
      console.log(
        "❌ LOGOUT ERROR:",
        error.response?.data || error.message
      );
    } finally {
      await removeToken();

      setToken(null);
      setUser(null);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Restore Session
  |--------------------------------------------------------------------------
  */

  const restoreSession = async () => {
    try {
      console.log("🔄 Restoring auth session...");

      const storedToken = await getToken();

      if (!storedToken) {
        setToken(null);
        setUser(null);
        return;
      }

      const data = await getUser(storedToken);

      setToken(storedToken);
      setUser(data);

      // Register device in background
      registerPushDevice();

      console.log("✅ User session restored");
    } catch (error) {
      console.log(
        "❌ RESTORE SESSION ERROR:",
        error.response?.status,
        error.response?.data || error.message
      );

      await removeToken();

      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Restore on App Start
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    restoreSession();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        loginWithGoogle,
        login,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};
