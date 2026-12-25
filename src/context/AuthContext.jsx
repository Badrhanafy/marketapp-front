import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";


import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { googleLogin as googleLoginApi } from "../api/auth";

import {
  login as loginApi,
  register as registerApi,
  getUser,
  logout as logoutApi,
} from "../api/auth";

import {
  saveToken,
  getToken,
  removeToken,
} from "../storage/token";

/* import {
  connectReverb,
  disconnectReverb,
} from "../services/reverb"; */

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
GoogleSignin.configure({
  webClientId:
    "391894346267-379amr1i7ul0upupp3hchddtbm8vl7nr.apps.googleusercontent.com",
});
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
      if (token) {
        await logoutApi(token);
      }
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

    console.log(
      "🔐 Stored token:",
      storedToken ? "EXISTS" : "NOT FOUND"
    );

    if (!storedToken) {
      setToken(null);
      setUser(null);
      return;
    }

    const data = await getUser(storedToken);

    console.log("✅ User restored:", data);

    setToken(storedToken);
    setUser(data);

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

/* useEffect(() => {
  if (!user?.id || !token) {
    disconnectReverb();
    return;
  }

  connectReverb(user.id, (notification) => {
    console.log("🔔 APP NOTIFICATION:", notification);

    // هنا من بعد نربطو notification state
    // و NotificationsScreen
  });

  return () => {
    disconnectReverb();
  };
}, [user?.id, token]); */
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