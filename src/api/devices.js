
import api from "./client";

export const registerDevice = async (deviceData) => {
  const response = await api.post("/devices/register", deviceData);
  return response.data;
};

export const unregisterDevice = async (pushToken) => {
  const response = await api.delete("/devices/unregister", {
    data: {
      expo_push_token: pushToken,
    },
  });

  return response.data;
};
