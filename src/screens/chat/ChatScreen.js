import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Alert,
  Animated,
  Easing,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  Mic,
  MoreHorizontal,
  Package,
  Pause,
  Play,
  Send,
  Square,
  X,
} from "lucide-react-native";

import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";

import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import api from "../../api/client";

import {
  subscribeToConversation,
  unsubscribeFromConversation,
  getReverbSocketId,
} from "../../services/reverb";

import { API_URL } from "../../constants/config";

const MEDIA_URL = API_URL.replace(/\/api\/?$/, "");

/* -------------------------------------------------------------------------- */
/* New palette                                                                */
/* -------------------------------------------------------------------------- */

const PALETTE = {
  // Brand — deep indigo / violet header
  brand: "#4F46E5",
  brandDark: "#312E81",
  brandLight: "#818CF8",
  brandTint: "#EEF2FF",

  // Accents
  coral: "#FB7185",
  coralDark: "#E11D48",
  coralTint: "#FFE4E6",

  teal: "#14B8A6",
  tealDark: "#0F766E",
  tealTint: "#CCFBF1",

  amber: "#F59E0B",
  amberTint: "#FEF3C7",
};

const clamp = (value, min, max) =>
  Math.min(Math.max(value, min), max);

const useResponsive = () => {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const h = width / 375;
    const v = height / 812;
    const sx = (n) => clamp(n * h, n * 0.85, n * 1.35);
    const sy = (n) => clamp(n * v, n * 0.9, n * 1.3);
    const fs = (n) => clamp(n * h, n * 0.92, n * 1.25);

    return {
      width,
      height,
      sx,
      sy,
      fs,
      isSmall: width < 360,
      isLarge: width > 414,
      isTablet: width >= 600,
      isLandscape: width > height,
    };
  }, [width, height]);
};

/* -------------------------------------------------------------------------- */
/* Helpers (unchanged)                                                        */
/* -------------------------------------------------------------------------- */

const normalizeMediaUrl = (value) => {
  if (!value || typeof value !== "string") return null;
  if (/^https?:\/\//i.test(value)) return value;
  const clean = value.replace(/^\/+/, "").replace(/^storage\//, "");
  return `${MEDIA_URL}/storage/${clean}`;
};

const getProductImage = (product) => {
  if (!product) return null;
  const media =
    product.media || product.product_media || product.productMedia || [];
  if (Array.isArray(media) && media.length) {
    const sorted = [...media].sort(
      (a, b) => Number(a?.order ?? 0) - Number(b?.order ?? 0)
    );
    const first = sorted[0];
    const path = first?.path || first?.url || first?.image || first?.src;
    const url = normalizeMediaUrl(path);
    if (url) return url;
  }
  return (
    normalizeMediaUrl(product.image) ||
    normalizeMediaUrl(product.image_url) ||
    normalizeMediaUrl(product.thumbnail)
  );
};

const getUserAvatar = (person) => {
  if (!person) return null;
  const avatar =
    typeof person.avatar === "object" && person.avatar
      ? person.avatar.url ||
        person.avatar.path ||
        person.avatar.src ||
        person.avatar.image
      : person.avatar;
  return (
    normalizeMediaUrl(avatar) ||
    normalizeMediaUrl(person.avatar_url) ||
    normalizeMediaUrl(person.profile_photo) ||
    normalizeMediaUrl(person.profile_picture) ||
    normalizeMediaUrl(person.profile_image) ||
    normalizeMediaUrl(person.photo) ||
    normalizeMediaUrl(person.image) ||
    normalizeMediaUrl(person.picture)
  );
};

const getInitial = (name) =>
  typeof name === "string" && name.trim()
    ? name.trim().charAt(0).toUpperCase()
    : "?";

const getDayKey = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

const isSameDay = (a, b) => getDayKey(a) === getDayKey(b);

const formatDayLabel = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (isSameDay(date, now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) return "Yesterday";
  try {
    return date.toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
    });
  } catch {
    return date.toDateString();
  }
};

const formatTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const formatDuration = (seconds = 0) => {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
};

const normalizeMessage = (raw, fallbackSenderId = null) => {
  if (!raw) return null;

  let message = raw;

  for (let i = 0; i < 3; i += 1) {
    if (typeof message === "string") {
      try {
        message = JSON.parse(message);
        continue;
      } catch {
        return null;
      }
    }

    if (
      message &&
      typeof message === "object" &&
      message.data &&
      typeof message.data === "object" &&
      !Array.isArray(message.data) &&
      !message.id &&
      !message.message
    ) {
      message = message.data;
      continue;
    }

    if (
      message &&
      typeof message === "object" &&
      typeof message.data === "string" &&
      !message.id
    ) {
      message = message.data;
      continue;
    }

    break;
  }

  if (
    message?.message &&
    typeof message.message === "object" &&
    !Array.isArray(message.message)
  ) {
    message = message.message;
  }

  if (!message || typeof message !== "object") return null;

  const product =
    message.product ?? message.product_data ?? message.productData ?? null;
  const sender = message.sender ?? message.user ?? null;

  const audioPath =
    message.audio_path ?? message.audioPath ?? message.voice_path ?? null;

  const audioUrl =
    message.audio_url ??
    message.audioUrl ??
    message.voice_url ??
    message.media_url ??
    (audioPath ? normalizeMediaUrl(audioPath) : null);

  const rawDuration =
    message.audio_duration ?? message.audioDuration ?? message.duration ?? 0;

  return {
    ...message,
    id:
      message.id ??
      `message-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    conversation_id:
      message.conversation_id ?? message.conversationId ?? null,
    sender_id:
      message.sender_id ??
      message.senderId ??
      sender?.id ??
      fallbackSenderId ??
      null,
    message:
      typeof message.message === "string"
        ? message.message
        : typeof message.body === "string"
        ? message.body
        : typeof message.content === "string"
        ? message.content
        : "",
    product_id:
      message.product_id ?? message.productId ?? product?.id ?? null,
    product,
    sender,
    audio_path: audioPath,
    audio_url: audioUrl ? normalizeMediaUrl(audioUrl) : null,
    audio_duration: Number(rawDuration) || 0,
    read_at: message.read_at ?? message.readAt ?? null,
    created_at:
      message.created_at ?? message.createdAt ?? new Date().toISOString(),
    updated_at: message.updated_at ?? message.updatedAt ?? null,
  };
};

const extractMessages = (json, fallbackSenderId = null) => {
  const raw =
    json?.data?.data ??
    json?.data?.messages ??
    json?.data ??
    json?.messages ??
    [];

  if (!Array.isArray(raw)) return [];

  return raw
    .map((item) => normalizeMessage(item, fallbackSenderId))
    .filter(Boolean)
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
};

const buildListData = (messages) => {
  const result = [];
  let lastDay = null;

  messages.forEach((message) => {
    const day = getDayKey(message.created_at);
    if (day && day !== lastDay) {
      result.push({
        type: "separator",
        id: `separator-${day}`,
        label: formatDayLabel(message.created_at),
      });
      lastDay = day;
    }
    result.push({ type: "message", id: String(message.id), message });
  });

  return result;
};

const mergeMessages = (current, incoming) => {
  if (!incoming) return current;

  const incomingId = String(incoming.id);
  const exactIndex = current.findIndex(
    (item) => String(item.id) === incomingId
  );

  if (exactIndex >= 0) {
    const copy = [...current];
    copy[exactIndex] = { ...copy[exactIndex], ...incoming };
    return copy;
  }

  const optimisticIndex = current.findIndex((item) => {
    if (!String(item.id).startsWith("temp-")) return false;
    const sameSender = Number(item.sender_id) === Number(incoming.sender_id);
    const sameText = (item.message || "") === (incoming.message || "");
    const sameProduct =
      String(item.product_id || "") === String(incoming.product_id || "");
    const closeInTime =
      Math.abs(
        new Date(item.created_at).getTime() -
          new Date(incoming.created_at).getTime()
      ) < 30000;
    const sameAudio =
      Boolean(item.audio_url) === Boolean(incoming.audio_url);
    return sameSender && sameText && sameProduct && sameAudio && closeInTime;
  });

  if (optimisticIndex >= 0) {
    const copy = [...current];
    copy[optimisticIndex] = { ...incoming, status: undefined };
    return copy.sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  }

  return [...current, incoming].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
};

/* -------------------------------------------------------------------------- */
/* Styles — fresh palette + responsive                                        */
/* -------------------------------------------------------------------------- */

const makeStyles = (theme, rs, insets) => {
  const { sx, sy, fs } = rs;

  const bubbleMax = rs.isSmall
    ? "88%"
    : rs.isLarge || rs.isTablet
    ? "70%"
    : "82%";

  const contentMax = rs.isTablet ? 720 : undefined;

  return StyleSheet.create({
    flex: { flex: 1 },
    container: { flex: 1, backgroundColor: theme.pageBg },
    listWrap: { flex: 1 },

    /* ---------- Header ---------- */
    header: {
      backgroundColor: theme.headerBg,
      paddingTop: insets.top + 8,
      paddingBottom: sy(16),
      paddingHorizontal: sx(12),
      flexDirection: "row",
      alignItems: "center",
      borderBottomStartRadius: sx(28),
      borderBottomEndRadius: sx(28),
      overflow: "hidden",
      shadowColor: theme.shadow,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.18,
      shadowRadius: 16,
      elevation: 8,
    },
    headerDecor: {
      position: "absolute",
      width: 200,
      height: 200,
      borderRadius: 100,
      backgroundColor: "rgba(255,255,255,0.08)",
      top: -110,
      end: -60,
    },
    headerDecor2: {
      position: "absolute",
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: "rgba(255,255,255,0.06)",
      bottom: -70,
      start: -30,
    },
    headerButton: {
      width: sx(42),
      height: sx(42),
      borderRadius: sx(16),
      backgroundColor: "rgba(255,255,255,0.16)",
      alignItems: "center",
      justifyContent: "center",
    },
    headerCenter: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: sx(10),
    },
    avatarRing: {
      width: sx(48),
      height: sx(48),
      borderRadius: sx(24),
      backgroundColor: "rgba(255,255,255,0.22)",
      alignItems: "center",
      justifyContent: "center",
    },
    avatar: {
      width: sx(42),
      height: sx(42),
      borderRadius: sx(21),
      backgroundColor: theme.brandDark,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarImage: { width: "100%", height: "100%" },
    avatarInitial: {
      color: "#FFFFFF",
      fontSize: fs(17),
      fontWeight: "900",
    },
    headerTextWrap: { flex: 1, marginStart: sx(10) },
    headerTitle: {
      color: "#FFFFFF",
      fontSize: fs(16.5),
      fontWeight: "900",
      letterSpacing: 0.2,
    },
    headerSubtitle: {
      color: "rgba(255,255,255,0.78)",
      fontSize: fs(11.5),
      fontWeight: "700",
      marginTop: 3,
      letterSpacing: 0.3,
    },

    /* ---------- List ---------- */
    listContent: {
      paddingHorizontal: sx(12),
      paddingTop: sy(16),
      paddingBottom: sy(18),
      ...(contentMax ? { maxWidth: contentMax, alignSelf: "center", width: "100%" } : null),
    },
    listEmptyContent: { flexGrow: 1, justifyContent: "center" },
    separatorRow: {
      width: "100%",
      alignItems: "center",
      marginTop: sy(16),
      marginBottom: sy(10),
    },
    separatorChip: {
      backgroundColor: theme.chipBg,
      paddingHorizontal: sx(14),
      paddingVertical: sy(6),
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.chipBorder,
    },
    separatorText: {
      color: theme.chipText,
      fontSize: fs(11),
      fontWeight: "900",
      letterSpacing: 0.6,
      textTransform: "uppercase",
    },

    /* ---------- Message rows ---------- */
    messageRow: {
      width: "100%",
      flexDirection: "row",
      marginBottom: sy(8),
    },
    messageRowMine: { justifyContent: "flex-end" },
    messageRowOther: { justifyContent: "flex-start" },
    bubble: {
      maxWidth: bubbleMax,
      minWidth: sx(96),
      paddingHorizontal: sx(13),
      paddingTop: sy(9),
      paddingBottom: sy(7),
      borderRadius: sx(20),
      overflow: "hidden",
    },
    bubbleMine: {
      backgroundColor: theme.bubbleMine,
      borderBottomEndRadius: sx(6),
    },
    bubbleOther: {
      backgroundColor: theme.bubbleOther,
      borderBottomStartRadius: sx(6),
      borderWidth: 1,
      borderColor: theme.cardBorder,
    },
    messageText: {
      fontSize: fs(14.5),
      lineHeight: fs(20),
      fontWeight: "500",
    },
    messageTextMine: { color: "#FFFFFF" },
    messageTextOther: { color: theme.titleText },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 4,
      marginTop: sy(5),
    },
    timeText: { fontSize: fs(10), fontWeight: "700" },
    timeMine: { color: "rgba(255,255,255,0.82)" },
    timeOther: { color: theme.mutedText },

    /* ---------- Product card ---------- */
    productCard: {
      width: sx(224),
      minHeight: sy(72),
      borderRadius: sx(14),
      marginBottom: sy(8),
      overflow: "hidden",
      flexDirection: "row",
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.cardBorder,
      shadowColor: theme.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 6,
      elevation: 2,
    },
    productImage: {
      width: sx(72),
      height: sx(72),
      backgroundColor: theme.greenChip,
      alignItems: "center",
      justifyContent: "center",
    },
    productInfo: { flex: 1, paddingHorizontal: sx(10), paddingVertical: sy(9) },
    productLabel: {
      color: theme.greenText,
      fontSize: fs(8.5),
      fontWeight: "900",
      letterSpacing: 1.2,
    },
    productName: {
      color: theme.titleText,
      fontSize: fs(12.5),
      fontWeight: "800",
      marginTop: sy(3),
    },
    productPrice: {
      color: theme.primary,
      fontSize: fs(12),
      fontWeight: "900",
      marginTop: sy(3),
    },

    /* ---------- Audio ---------- */
    audioWrap: {
      width: sx(224),
      maxWidth: "100%",
      flexDirection: "row",
      alignItems: "center",
      gap: sx(9),
      paddingVertical: sy(3),
      minHeight: sy(48),
    },
    audioPlay: {
      width: sx(38),
      height: sx(38),
      borderRadius: sx(19),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.22)",
    },
    audioPlayOther: { backgroundColor: theme.greenChip },
    audioBody: { flex: 1 },
    audioTrack: {
      height: 4,
      borderRadius: 3,
      overflow: "hidden",
      backgroundColor: "rgba(255,255,255,0.34)",
    },
    audioTrackOther: { backgroundColor: theme.surfaceAlt },
    audioProgress: {
      height: "100%",
      borderRadius: 3,
      backgroundColor: "#FFFFFF",
    },
    audioProgressOther: { backgroundColor: theme.primary },
    audioDurationRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: sy(5),
    },
    audioDuration: { fontSize: fs(10), fontWeight: "700" },

    /* ---------- Empty ---------- */
    empty: { alignItems: "center", justifyContent: "center", padding: 30 },
    emptyIcon: {
      width: sx(68),
      height: sx(68),
      borderRadius: sx(34),
      backgroundColor: theme.chipBg,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.chipBorder,
    },
    emptyTitle: {
      color: theme.titleText,
      fontSize: fs(17),
      fontWeight: "900",
      marginTop: 16,
      textAlign: "center",
    },
    emptyText: {
      color: theme.mutedText,
      fontSize: fs(13),
      marginTop: 6,
      textAlign: "center",
      lineHeight: fs(19),
    },
    noConversation: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 30,
    },
    skeletonWrap: { paddingTop: sy(6) },
    skelBubble: {
      height: sy(42),
      borderRadius: sx(20),
      backgroundColor: theme.surfaceAlt,
      marginBottom: sy(10),
    },

    /* ---------- FAB ---------- */
    fab: {
      position: "absolute",
      end: sx(14),
      bottom: sy(14),
      width: sx(44),
      height: sx(44),
      borderRadius: sx(22),
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.cardBorder,
      shadowColor: theme.shadow,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.22,
      shadowRadius: 12,
      elevation: 8,
    },
    fabBadge: {
      position: "absolute",
      top: -7,
      end: -4,
      minWidth: 20,
      height: 20,
      paddingHorizontal: 5,
      borderRadius: 10,
      backgroundColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    fabBadgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },

    /* ---------- Composer ---------- */
    inputArea: {
      backgroundColor: theme.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
      paddingHorizontal: sx(10),
      paddingTop: sy(8),
      ...(contentMax ? { maxWidth: contentMax, alignSelf: "center", width: "100%" } : null),
    },
    pendingWrap: { marginBottom: sy(8) },
    pendingCard: {
      flexDirection: "row",
      alignItems: "center",
      overflow: "hidden",
      borderRadius: sx(16),
      backgroundColor: theme.greenSoft,
      borderWidth: 1,
      borderColor: theme.greenChip,
      paddingEnd: sx(38),
    },
    pendingImage: {
      width: sx(62),
      height: sx(62),
      backgroundColor: theme.greenChip,
      alignItems: "center",
      justifyContent: "center",
    },
    pendingInfo: { flex: 1, paddingHorizontal: sx(10), paddingVertical: sy(8) },
    pendingLabel: {
      color: theme.greenText,
      fontSize: fs(8.5),
      fontWeight: "900",
      letterSpacing: 1.2,
    },
    pendingName: {
      color: theme.titleText,
      fontSize: fs(13),
      fontWeight: "800",
      marginTop: 2,
    },
    pendingPrice: {
      color: theme.primary,
      fontSize: fs(11.5),
      fontWeight: "900",
      marginTop: 2,
    },
    pendingRemove: {
      position: "absolute",
      top: sy(8),
      end: sx(8),
      width: sx(26),
      height: sx(26),
      borderRadius: sx(13),
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.cardBorder,
    },
    inputRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: sx(8),
    },
    inputContainer: {
      flex: 1,
      backgroundColor: theme.fieldBg,
      borderRadius: sx(26),
      borderWidth: 1.5,
      paddingStart: sx(18),
      paddingEnd: sx(12),
      justifyContent: "center",
    },
    input: {
      color: theme.titleText,
      fontSize: fs(15),
      lineHeight: fs(20),
      paddingTop: 0,
      paddingBottom: 0,
      textAlignVertical: "center",
    },
    sendButton: {
      width: sx(50),
      height: sx(50),
      borderRadius: sx(25),
      backgroundColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.28,
      shadowRadius: 10,
      elevation: 5,
    },
    recordingText: {
      color: PALETTE.coralDark,
      fontWeight: "900",
      fontSize: fs(13),
    },
    previewText: {
      color: theme.titleText,
      fontWeight: "800",
      fontSize: fs(13),
    },
  });
};

/* -------------------------------------------------------------------------- */
/* Small components                                                           */
/* -------------------------------------------------------------------------- */

const BubbleProduct = memo(function BubbleProduct({ product, st, rs }) {
  const image = getProductImage(product);

  return (
    <View style={st.productCard}>
      {image ? (
        <Image
          source={{ uri: image }}
          style={{ width: rs.sx(72), height: rs.sx(72) }}
          resizeMode="cover"
        />
      ) : (
        <View style={st.productImage}>
          <Package size={rs.sx(22)} color={PALETTE.tealDark} />
        </View>
      )}

      <View style={st.productInfo}>
        <Text style={st.productLabel}>PRODUCT</Text>
        <Text style={st.productName} numberOfLines={2}>
          {product.name || product.product_name || "Product"}
        </Text>
        {product.price != null ? (
          <Text style={st.productPrice}>{product.price} MAD</Text>
        ) : null}
      </View>
    </View>
  );
});

const VoiceMessagePlayer = memo(function VoiceMessagePlayer({
  uri,
  duration,
  isMine,
  st,
  rs,
}) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  const playing = Boolean(status?.playing);
  const totalDuration =
    Number(status?.duration) > 0
      ? Number(status.duration)
      : Number(duration) || 0;
  const currentTime = Math.max(0, Number(status?.currentTime) || 0);

  const progress =
    totalDuration > 0 ? clamp(currentTime / totalDuration, 0, 1) : 0;

  const togglePlayback = useCallback(async () => {
    try {
      if (playing) {
        player.pause();
      } else {
        if (totalDuration > 0 && currentTime >= totalDuration - 0.25) {
          await player.seekTo(0);
        }
        await setAudioModeAsync({
          playsInSilentMode: true,
          allowsRecording: false,
        });
        player.play();
      }
    } catch (error) {
      console.log("VOICE PLAYBACK ERROR:", error);
      Alert.alert("Audio error", "Unable to play this voice message.");
    }
  }, [playing, player, totalDuration, currentTime]);

  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {
        // Player may already be released by expo-audio.
      }
    };
  }, [player]);

  const iconColor = isMine ? "#FFFFFF" : PALETTE.tealDark;

  return (
    <View style={st.audioWrap}>
      <Pressable
        onPress={togglePlayback}
        style={[st.audioPlay, !isMine && st.audioPlayOther]}
        hitSlop={6}
      >
        {playing ? (
          <Pause size={rs.sx(17)} color={iconColor} fill={iconColor} />
        ) : (
          <Play size={rs.sx(17)} color={iconColor} fill={iconColor} />
        )}
      </Pressable>

      <View style={st.audioBody}>
        <View style={[st.audioTrack, !isMine && st.audioTrackOther]}>
          <View
            style={[
              st.audioProgress,
              !isMine && st.audioProgressOther,
              { width: `${progress * 100}%` },
            ]}
          />
        </View>

        <View style={st.audioDurationRow}>
          <Text
            style={[
              st.audioDuration,
              {
                color: isMine
                  ? "rgba(255,255,255,0.9)"
                  : st.audioDuration.color || "#777",
              },
            ]}
          >
            {formatDuration(currentTime)}
          </Text>
          <Text
            style={[
              st.audioDuration,
              { color: isMine ? "rgba(255,255,255,0.75)" : "#888888" },
            ]}
          >
            {formatDuration(totalDuration || duration)}
          </Text>
        </View>
      </View>
    </View>
  );
});

const MessageRow = memo(function MessageRow({
  item,
  isMine,
  fresh,
  onAnimated,
  st,
  rs,
}) {
  const anim = useRef(new Animated.Value(fresh ? 0 : 1)).current;

  useEffect(() => {
    if (!fresh) return;
    Animated.timing(anim, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => onAnimated?.(item.id));
  }, [anim, fresh, item.id, onAnimated]);

  const sending = item.status === "sending";
  const audioUri = item.audio_url || normalizeMediaUrl(item.audio_path);

  return (
    <Animated.View
      style={[
        st.messageRow,
        isMine ? st.messageRowMine : st.messageRowOther,
        {
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [10, 0],
              }),
            },
            {
              scale: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.97, 1],
              }),
            },
          ],
        },
      ]}
    >
      <View style={[st.bubble, isMine ? st.bubbleMine : st.bubbleOther]}>
        {item.product ? (
          <BubbleProduct product={item.product} st={st} rs={rs} />
        ) : null}

        {audioUri ? (
          <VoiceMessagePlayer
            uri={audioUri}
            duration={item.audio_duration}
            isMine={isMine}
            st={st}
            rs={rs}
          />
        ) : null}

        {item.message ? (
          <Text
            style={[
              st.messageText,
              isMine ? st.messageTextMine : st.messageTextOther,
            ]}
          >
            {item.message}
          </Text>
        ) : null}

        <View style={st.metaRow}>
          <Text style={[st.timeText, isMine ? st.timeMine : st.timeOther]}>
            {formatTime(item.created_at)}
          </Text>

          {isMine ? (
            sending ? (
              <Clock size={12} color="rgba(255,255,255,0.78)" />
            ) : item.read_at ? (
              <CheckCheck size={14} color="#BFDBFE" />
            ) : (
              <Check size={14} color="rgba(255,255,255,0.78)" />
            )
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
});

const DateSeparator = memo(function DateSeparator({ label, st }) {
  return (
    <View style={st.separatorRow}>
      <View style={st.separatorChip}>
        <Text style={st.separatorText}>{label}</Text>
      </View>
    </View>
  );
});

const SkeletonBubbles = memo(function SkeletonBubbles({ st }) {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const rows = [
    { width: "58%", mine: false },
    { width: "42%", mine: true },
    { width: "66%", mine: false },
    { width: "36%", mine: true },
  ];

  return (
    <View style={st.skeletonWrap}>
      {rows.map((row, index) => (
        <Animated.View
          key={index}
          style={[
            st.skelBubble,
            {
              width: row.width,
              alignSelf: row.mine ? "flex-end" : "flex-start",
              opacity: pulse,
            },
          ]}
        />
      ))}
    </View>
  );
});

/* -------------------------------------------------------------------------- */
/* Composer — responsive + keyboard aware                                     */
/* -------------------------------------------------------------------------- */

const Composer = memo(function Composer({
  theme,
  st,
  rs,
  insets,
  disabled,
  pendingProduct,
  onRemoveProduct,
  onSend,
  onSendAudio,
  keyboardHeight,
}) {
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const [pendingAudio, setPendingAudio] = useState(null);
  const [sendingAudio, setSendingAudio] = useState(false);

  const minHeight = rs.fs(20) + 22;
  const maxHeight = rs.fs(20) * 5 + 22;
  const [inputHeight, setInputHeight] = useState(minHeight);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);
  const isRecording = Boolean(recorderState?.isRecording);

  const canSend = input.trim().length > 0 && !disabled;

  const sendAnim = useRef(new Animated.Value(canSend ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(sendAnim, {
      toValue: canSend ? 1 : 0,
      friction: 6,
      tension: 140,
      useNativeDriver: true,
    }).start();
  }, [canSend, sendAnim]);

  const handleContentSize = useCallback(
    (event) => {
      const height = event.nativeEvent.contentSize.height + 22;
      const next = clamp(height, minHeight, maxHeight);
      setInputHeight((previous) =>
        Math.abs(previous - next) < 1 ? previous : next
      );
    },
    [minHeight, maxHeight]
  );

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || disabled) return;
    setInput("");
    setInputHeight(minHeight);
    const success = await onSend(text);
    if (!success) setInput((current) => (current ? current : text));
  }, [input, disabled, onSend, minHeight]);

  const startRecording = useCallback(async () => {
    if (disabled || sendingAudio || isRecording) return;
    try {
      const permission =
        await AudioModule.requestRecordingPermissionsAsync();
      if (!permission?.granted) {
        Alert.alert(
          "Microphone permission",
          "Please allow microphone access to record voice messages."
        );
        return;
      }
      Keyboard.dismiss();
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
    } catch (error) {
      console.log("AUDIO RECORD START ERROR:", error);
      Alert.alert("Recording error", "Unable to start recording.");
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          allowsRecording: false,
        });
      } catch {
        // Ignore audio mode reset errors.
      }
    }
  }, [audioRecorder, disabled, sendingAudio, isRecording]);

  const stopRecording = useCallback(async () => {
    if (!isRecording) return;
    try {
      const durationBeforeStop =
        Number(recorderState?.durationMillis) || 0;
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      if (!uri) {
        Alert.alert("Recording error", "The audio file was not created.");
        return;
      }
      setPendingAudio({
        uri,
        duration: Math.max(1, Math.ceil(durationBeforeStop / 1000)),
      });
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
      });
    } catch (error) {
      console.log("AUDIO RECORD STOP ERROR:", error);
      Alert.alert("Recording error", "Unable to finish recording.");
    }
  }, [audioRecorder, isRecording, recorderState?.durationMillis]);

  const cancelRecording = useCallback(async () => {
    try {
      if (isRecording) await audioRecorder.stop();
      setPendingAudio(null);
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
      });
    } catch (error) {
      console.log("AUDIO CANCEL ERROR:", error);
    }
  }, [audioRecorder, isRecording]);

  const sendRecordedAudio = useCallback(async () => {
    if (!pendingAudio || sendingAudio || disabled) return;
    setSendingAudio(true);
    try {
      const success = await onSendAudio(
        pendingAudio.uri,
        pendingAudio.duration
      );
      if (success) setPendingAudio(null);
    } finally {
      setSendingAudio(false);
    }
  }, [pendingAudio, sendingAudio, disabled, onSendAudio]);

  const pendingImage = pendingProduct ? getProductImage(pendingProduct) : null;

  const recordingDuration = Math.floor(
    (Number(recorderState?.durationMillis) || 0) / 1000
  );

  // On Android the OS doesn't resize the window when the keyboard opens
  // in some configurations, so we add a bottom padding measured from
  // the keyboard height. On iOS the KeyboardAvoidingView handles it.
  const bottomPadding =
    Platform.OS === "android"
      ? Math.max(keyboardHeight > 0 ? 10 : insets.bottom, 10)
      : 10;

  const keyboardPadding =
    Platform.OS === "android" && keyboardHeight > 0
      ? keyboardHeight - insets.bottom
      : 0;

  return (
    <View
      style={[
        st.inputArea,
        {
          paddingBottom: bottomPadding + Math.max(0, keyboardPadding),
        },
      ]}
    >
      {pendingProduct ? (
        <View style={st.pendingWrap}>
          <View style={st.pendingCard}>
            {pendingImage ? (
              <Image
                source={{ uri: pendingImage }}
                style={{ width: rs.sx(62), height: rs.sx(62) }}
                resizeMode="cover"
              />
            ) : (
              <View style={st.pendingImage}>
                <Package size={rs.sx(22)} color={PALETTE.tealDark} />
              </View>
            )}

            <View style={st.pendingInfo}>
              <Text style={st.pendingLabel}>ATTACHED PRODUCT</Text>
              <Text style={st.pendingName} numberOfLines={1}>
                {pendingProduct.name ||
                  pendingProduct.product_name ||
                  "Product"}
              </Text>
              {pendingProduct.price != null ? (
                <Text style={st.pendingPrice}>
                  {pendingProduct.price} MAD
                </Text>
              ) : null}
            </View>

            <Pressable
              onPress={onRemoveProduct}
              style={st.pendingRemove}
              hitSlop={6}
            >
              <X size={rs.sx(14)} color={theme.mutedText} />
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={st.inputRow}>
        {isRecording ? (
          <>
            <Pressable
              onPress={cancelRecording}
              style={[st.sendButton, { backgroundColor: PALETTE.coralDark }]}
              hitSlop={6}
            >
              <X size={rs.sx(19)} color="#FFFFFF" />
            </Pressable>

            <View
              style={[
                st.inputContainer,
                { minHeight: rs.sy(50), justifyContent: "center" },
              ]}
            >
              <Text style={st.recordingText}>
                ● Recording {formatDuration(recordingDuration)}
              </Text>
            </View>

            <Pressable
              onPress={stopRecording}
              style={st.sendButton}
              hitSlop={6}
            >
              <Square
                size={rs.sx(18)}
                color="#FFFFFF"
                fill="#FFFFFF"
              />
            </Pressable>
          </>
        ) : pendingAudio ? (
          <>
            <Pressable
              onPress={() => setPendingAudio(null)}
              style={[st.sendButton, { backgroundColor: PALETTE.coralDark }]}
              hitSlop={6}
            >
              <X size={rs.sx(19)} color="#FFFFFF" />
            </Pressable>

            <View
              style={[
                st.inputContainer,
                { minHeight: rs.sy(50), justifyContent: "center" },
              ]}
            >
              <Text style={st.previewText}>
                Voice message · {formatDuration(pendingAudio.duration)}
              </Text>
            </View>

            <Pressable
              onPress={sendRecordedAudio}
              disabled={sendingAudio || disabled}
              style={[
                st.sendButton,
                { opacity: sendingAudio || disabled ? 0.55 : 1 },
              ]}
              hitSlop={6}
            >
              <Send size={rs.sx(19)} color="#FFFFFF" />
            </Pressable>
          </>
        ) : (
          <>
            <View
              style={[
                st.inputContainer,
                {
                  minHeight: inputHeight,
                  borderColor: focused ? theme.primary : "transparent",
                },
              ]}
            >
              <TextInput
                value={input}
                onChangeText={setInput}
                onContentSizeChange={handleContentSize}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder={
                  pendingProduct
                    ? "Write your message..."
                    : "Type your message here..."
                }
                placeholderTextColor={theme.mutedText}
                multiline
                maxLength={2000}
                scrollEnabled={inputHeight >= maxHeight}
                style={[st.input, { height: inputHeight - 22 }]}
                editable={!disabled}
                returnKeyType="default"
              />
            </View>

            {input.trim().length > 0 ? (
              <Animated.View
                style={{
                  opacity: sendAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.55, 1],
                  }),
                  transform: [
                    {
                      scale: sendAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.88, 1],
                      }),
                    },
                  ],
                }}
              >
                <Pressable
                  onPress={handleSend}
                  disabled={!canSend}
                  style={[st.sendButton, { opacity: canSend ? 1 : 0.5 }]}
                  hitSlop={6}
                >
                  <Send size={rs.sx(19)} color="#FFFFFF" />
                </Pressable>
              </Animated.View>
            ) : (
              <Pressable
                onPress={startRecording}
                disabled={disabled}
                style={[st.sendButton, { opacity: disabled ? 0.5 : 1 }]}
                hitSlop={6}
              >
                <Mic size={rs.sx(20)} color="#FFFFFF" />
              </Pressable>
            )}
          </>
        )}
      </View>
    </View>
  );
});

/* -------------------------------------------------------------------------- */
/* Screen                                                                     */
/* -------------------------------------------------------------------------- */

export default function ChatScreen({ navigation, route }) {
  const { user, token } = useAuth();
  const { colors, isDark } = useTheme();

  const insets = useSafeAreaInsets();
  const rs = useResponsive();
  const isFocused = useIsFocused();

  const params = route?.params || {};
  const conversationId = params.conversationId
    ? Number(params.conversationId)
    : null;

  const routeProduct = params.product || null;
  const sellerId =
    params.sellerId ??
    routeProduct?.user_id ??
    routeProduct?.user?.id ??
    null;

  const fromProductDetails = Boolean(params.fromProductDetails);

  /* ---------- Theme (new palette, light + dark) ---------- */
  const theme = useMemo(() => {
    const light = !isDark;

    return {
      pageBg: light ? "#F3F4FF" : "#0B1020",
      surface: light ? "#FFFFFF" : "#121829",
      surfaceAlt: light ? "#EEF0F6" : "#1B2236",
      border: light ? "#E2E5F0" : "#222B42",
      fieldBg: light ? "#F7F8FC" : "#1A2134",

      primary: PALETTE.brand,
      brandDark: PALETTE.brandDark,

      // Bubbles — coral for mine, light indigo-tint for theirs
      bubbleMine: PALETTE.coral,
      bubbleOther: light ? "#FFFFFF" : "#1A2134",

      // Header
      headerBg: light ? PALETTE.brand : "#1B1F3B",

      // Text
      titleText: light ? "#1B1F3B" : "#F1F5F9",
      mutedText: light ? "#8A8FA3" : "#8B93A7",

      // Chips / separators
      greenSoft: light ? PALETTE.tealTint : "rgba(20,184,166,0.10)",
      greenChip: light ? PALETTE.tealTint : "rgba(20,184,166,0.18)",
      greenText: light ? PALETTE.tealDark : PALETTE.teal,

      chipBg: light ? PALETTE.brandTint : "rgba(129,140,248,0.16)",
      chipBorder: light ? "#D8DCFB" : "rgba(129,140,248,0.28)",
      chipText: light ? PALETTE.brandDark : PALETTE.brandLight,

      cardBorder: light ? "#E4E7F2" : "rgba(255,255,255,0.08)",
      shadow: light ? "#1B1F3B" : "#000000",
    };
  }, [isDark]);

  const st = useMemo(
    () => makeStyles(theme, rs, { top: insets.top, bottom: insets.bottom }),
    [theme, rs, insets.top, insets.bottom]
  );

  /* Refs */
  const flatListRef = useRef(null);
  const isFocusedRef = useRef(false);
  const conversationIdRef = useRef(conversationId);
  const markingAsReadRef = useRef(false);
  const isAtBottomRef = useRef(true);
  const initialScrollDoneRef = useRef(false);
  const listLenRef = useRef(0);
  const freshIdsRef = useRef(new Set());

  /* Keyboard height for Android fallback */
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e?.endCoordinates?.height ?? 0;
      setKeyboardHeight(h);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    isFocusedRef.current = isFocused;
  }, [isFocused]);

  useEffect(() => {
    conversationIdRef.current = conversationId;
  }, [conversationId]);

  /* State */
  const [conversation, setConversation] = useState(
    params.conversation || null
  );
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(Boolean(conversationId));
  const [pendingProduct, setPendingProduct] = useState(
    fromProductDetails && routeProduct ? routeProduct : null
  );
  const [otherUser, setOtherUser] = useState(null);
  const [showFab, setShowFab] = useState(false);
  const [newCount, setNewCount] = useState(0);

  /* Derived data */
  const pendingProductId = useMemo(
    () => (pendingProduct?.id ? Number(pendingProduct.id) : null),
    [pendingProduct]
  );

  const listData = useMemo(() => buildListData(messages), [messages]);

  listLenRef.current = listData.length;

  const derivedOtherUser = useMemo(() => {
    if (otherUser) return otherUser;
    const participant =
      conversation?.other_user ||
      conversation?.otherUser ||
      conversation?.seller ||
      conversation?.user;
    if (participant) return participant;

    return (
      messages.find(
        (message) =>
          message?.sender &&
          Number(message.sender.id) !== Number(user?.id)
      )?.sender || null
    );
  }, [otherUser, conversation, messages, user?.id]);

  const headerName =
    derivedOtherUser?.name || derivedOtherUser?.username || "Chat";

  const headerAvatarUri = getUserAvatar(derivedOtherUser);
  const headerInitial = getInitial(headerName);

  /* Load conversation */
  const loadConversation = useCallback(async () => {
    if (!conversationId) return null;
    try {
      const response = await api.get(`/conversations/${conversationId}`);
      const data = response?.data?.data ?? response?.data ?? null;
      if (!data) return null;
      setConversation(data);
      const participant =
        data.other_user || data.otherUser || data.seller || data.user || null;
      if (participant) setOtherUser(participant);
      return data;
    } catch (error) {
      console.log(
        "LOAD CONVERSATION ERROR:",
        error?.response?.data || error?.message
      );
      return null;
    }
  }, [conversationId]);

  /* Load messages */
  const loadMessages = useCallback(async () => {
    if (!conversationId) return [];
    try {
      const response = await api.get(
        `/conversations/${conversationId}/messages`
      );
      const normalized = extractMessages(response?.data, user?.id);
      setMessages(normalized);
      return normalized;
    } catch (error) {
      console.log(
        "LOAD MESSAGES ERROR:",
        error?.response?.data || error?.message
      );
      return [];
    }
  }, [conversationId, user?.id]);

  /* Mark incoming messages as read on the server. */
  const markMessagesAsRead = useCallback(async () => {
    if (
      !conversationId ||
      !token ||
      !isFocusedRef.current ||
      markingAsReadRef.current
    ) {
      return;
    }

    markingAsReadRef.current = true;

    try {
      const socketId = getReverbSocketId?.();
      const response = await api.post(
        `/conversations/${conversationId}/messages/read`,
        {},
        {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
            ...(socketId ? { "X-Socket-ID": socketId } : {}),
          },
        }
      );

      const readAt =
        response?.data?.read_at ||
        response?.data?.data?.read_at ||
        new Date().toISOString();

      setMessages((current) =>
        current.map((message) => {
          const isMine = Number(message.sender_id) === Number(user?.id);
          if (!isMine || message.read_at) return message;
          return { ...message, read_at: readAt };
        })
      );
    } catch (error) {
      console.log(
        "MARK AS READ ERROR:",
        error?.response?.data || error?.message
      );
    } finally {
      markingAsReadRef.current = false;
    }
  }, [conversationId, token, user?.id]);

  /* Initial load and route changes */
  useEffect(() => {
    let active = true;

    const initialize = async () => {
      setLoading(true);
      setMessages([]);
      initialScrollDoneRef.current = false;
      isAtBottomRef.current = true;

      if (!conversationId) {
        setLoading(false);
        return;
      }

      await Promise.all([loadConversation(), loadMessages()]);

      if (active) setLoading(false);
    };

    initialize();

    return () => {
      active = false;
    };
  }, [conversationId, loadConversation, loadMessages]);

  /* Mark as read whenever the chat becomes active */
  useEffect(() => {
    if (!conversationId || !token || !isFocused) return;
    const timer = setTimeout(() => {
      markMessagesAsRead();
    }, 180);
    return () => clearTimeout(timer);
  }, [
    conversationId,
    token,
    isFocused,
    messages.length,
    markMessagesAsRead,
  ]);

  /* Realtime incoming message */
  const handleRealtimeMessage = useCallback(
    (payload) => {
      const normalized = normalizeMessage(payload, null);
      if (!normalized) return;

      if (
        conversationIdRef.current &&
        normalized.conversation_id &&
        Number(normalized.conversation_id) !==
          Number(conversationIdRef.current)
      ) {
        return;
      }

      setMessages((previous) => mergeMessages(previous, normalized));

      const mine = Number(normalized.sender_id) === Number(user?.id);

      if (!isAtBottomRef.current && !mine) {
        setNewCount((count) => count + 1);
      }

      if (isFocusedRef.current) {
        setTimeout(() => markMessagesAsRead(), 120);
      }
    },
    [markMessagesAsRead, user?.id]
  );

  /* Reverb subscription */
  useEffect(() => {
    if (!conversationId) return undefined;

    let active = true;

    const subscribe = async () => {
      try {
        await subscribeToConversation(conversationId, (payload) => {
          if (active) handleRealtimeMessage(payload);
        });
      } catch (error) {
        console.log("CONVERSATION SUBSCRIBE ERROR:", error);
      }
    };

    subscribe();

    return () => {
      active = false;
      try {
        unsubscribeFromConversation(conversationId);
      } catch (error) {
        console.log("CONVERSATION UNSUBSCRIBE ERROR:", error);
      }
    };
  }, [conversationId, handleRealtimeMessage]);

  /* Scroll */
  const scrollToBottom = useCallback((animated = true) => {
    requestAnimationFrame(() => {
      flatListRef.current?.scrollToEnd?.({ animated });
    });
  }, []);

  const handleScroll = useCallback((event) => {
    const { contentOffset, contentSize, layoutMeasurement } =
      event.nativeEvent;

    const distance =
      contentSize.height - (contentOffset.y + layoutMeasurement.height);

    const atBottom = distance < 60;
    isAtBottomRef.current = atBottom;

    const shouldShow = distance > 280;
    setShowFab((previous) =>
      previous === shouldShow ? previous : shouldShow
    );

    if (atBottom) setNewCount(0);
  }, []);

  const handleContentSizeChange = useCallback(() => {
    if (!initialScrollDoneRef.current) {
      if (listLenRef.current > 0) {
        scrollToBottom(false);
        initialScrollDoneRef.current = true;
      }
      return;
    }

    if (isAtBottomRef.current) scrollToBottom(true);
  }, [scrollToBottom]);

  const handleListLayout = useCallback(() => {
    if (isAtBottomRef.current && initialScrollDoneRef.current) {
      scrollToBottom(false);
    }
  }, [scrollToBottom]);

  const handleFabPress = useCallback(() => {
    isAtBottomRef.current = true;
    setNewCount(0);
    scrollToBottom(true);
  }, [scrollToBottom]);

  const fabAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fabAnim, {
      toValue: showFab ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [showFab, fabAnim]);

  /* Send text message with optimistic bubble */
  const sendMessage = useCallback(
    async (text) => {
      if (!text) return false;

      if (!conversationId) {
        Alert.alert("Chat unavailable", "There is no conversation yet.");
        return false;
      }

      const tempId = `temp-${Date.now()}-${Math.random()}`;
      const productSnapshot = pendingProduct;
      const productId = pendingProductId;

      const optimistic = {
        id: tempId,
        conversation_id: conversationId,
        sender_id: user?.id ?? null,
        message: text,
        product_id: productId,
        product: productSnapshot,
        sender: null,
        audio_url: null,
        audio_duration: 0,
        read_at: null,
        created_at: new Date().toISOString(),
        updated_at: null,
        status: "sending",
      };

      isAtBottomRef.current = true;
      freshIdsRef.current.add(tempId);
      setMessages((previous) => [...previous, optimistic]);
      setPendingProduct(null);

      try {
        const socketId = getReverbSocketId?.();
        const headers = {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(socketId ? { "X-Socket-ID": socketId } : {}),
        };

        const response = await api.post(
          `/conversations/${conversationId}/messages`,
          {
            message: text,
            ...(productId ? { product_id: productId } : {}),
          },
          { headers }
        );

        const raw = response?.data?.data ?? response?.data ?? null;
        const sent = normalizeMessage(raw, user?.id);

        if (sent) {
          setMessages((previous) =>
            mergeMessages(previous, sent).filter(
              (item) => String(item.id) !== String(tempId)
            )
          );
        } else {
          setMessages((previous) =>
            previous.map((item) =>
              item.id === tempId ? { ...item, status: undefined } : item
            )
          );
        }

        isAtBottomRef.current = true;
        scrollToBottom(true);
        return true;
      } catch (error) {
        console.log(
          "SEND MESSAGE ERROR:",
          error?.response?.data || error?.message
        );

        setMessages((previous) =>
          previous.filter((item) => item.id !== tempId)
        );
        setPendingProduct(productSnapshot);

        Alert.alert(
          "Message failed",
          error?.response?.data?.message ||
            "Unable to send your message. Please try again."
        );

        return false;
      }
    },
    [
      conversationId,
      pendingProduct,
      pendingProductId,
      token,
      user?.id,
      scrollToBottom,
    ]
  );

  /* Send voice message using Laravel multipart endpoint */
  const sendAudioMessage = useCallback(
    async (uri, duration) => {
      if (!conversationId || !uri) return false;

      try {
        const extension = uri.split("?")[0].split(".").pop()?.toLowerCase();

        const mimeTypes = {
          m4a: "audio/m4a",
          mp4: "audio/mp4",
          mp3: "audio/mpeg",
          wav: "audio/wav",
          ogg: "audio/ogg",
          webm: "audio/webm",
        };

        const formData = new FormData();

        formData.append("audio", {
          uri: Platform.OS === "ios" ? uri.replace("file://", "") : uri,
          name: `voice-message.${extension || "m4a"}`,
          type: mimeTypes[extension] || "audio/mp4",
        });

        formData.append("audio_duration", String(duration));

        const socketId = getReverbSocketId?.();

        const headers = {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(socketId ? { "X-Socket-ID": socketId } : {}),
        };

        const response = await api.post(
          `/conversations/${conversationId}/messages`,
          formData,
          { headers, transformRequest: [(data) => data] }
        );

        const rawMessage = response?.data?.data ?? response?.data ?? null;
        const sentMessage = normalizeMessage(rawMessage, user?.id);

        if (sentMessage) {
          setMessages((prev) => {
            const exists = prev.some(
              (item) => String(item.id) === String(sentMessage.id)
            );
            if (exists) return prev;
            return [...prev, sentMessage];
          });

          isAtBottomRef.current = true;
          setTimeout(() => scrollToBottom(true), 100);
        }

        return true;
      } catch (error) {
        console.log(
          "SEND AUDIO ERROR:",
          error?.response?.data || error?.message
        );

        Alert.alert(
          "Audio failed",
          error?.response?.data?.message || "Unable to send voice message."
        );

        return false;
      }
    },
    [conversationId, token, user?.id, scrollToBottom]
  );

  const removePendingProduct = useCallback(() => {
    setPendingProduct(null);
  }, []);

  const handleAnimated = useCallback((id) => {
    freshIdsRef.current.delete(String(id));
  }, []);

  /* List renderers */
  const renderListItem = useCallback(
    ({ item }) => {
      if (item.type === "separator") {
        return <DateSeparator label={item.label} st={st} />;
      }

      const message = item.message;
      const isMine = Number(message.sender_id) === Number(user?.id);

      return (
        <MessageRow
          item={message}
          isMine={isMine}
          fresh={freshIdsRef.current.has(String(message.id))}
          onAnimated={handleAnimated}
          st={st}
          rs={rs}
        />
      );
    },
    [st, rs, user?.id, handleAnimated]
  );

  const renderEmpty = useCallback(() => {
    if (loading) return <SkeletonBubbles st={st} />;

    return (
      <View style={st.empty}>
        <View style={st.emptyIcon}>
          <Send size={rs.sx(24)} color={theme.primary} />
        </View>
        <Text style={st.emptyTitle}>Start conversation</Text>
        <Text style={st.emptyText}>
          Send a message to start chatting.
        </Text>
      </View>
    );
  }, [loading, st, rs, theme.primary]);

  const renderNoConversation = () => (
    <View style={st.noConversation}>
      <View style={st.emptyIcon}>
        <Package size={rs.sx(26)} color={theme.primary} />
      </View>
      <Text style={st.emptyTitle}>Conversation not found</Text>
      <Text style={st.emptyText}>
        There is no existing conversation ID for this chat.
      </Text>
    </View>
  );

  /* UI */
  return (
    <View style={st.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />

      <KeyboardAvoidingView
        style={st.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        {/* Header */}
        <View style={st.header}>
          <View style={st.headerDecor} pointerEvents="none" />
          <View style={st.headerDecor2} pointerEvents="none" />

          <Pressable
            onPress={() => navigation.goBack()}
            style={st.headerButton}
            hitSlop={8}
          >
            <ArrowLeft size={rs.sx(20)} color="#FFFFFF" />
          </Pressable>

          <View style={st.headerCenter}>
            <View style={st.avatarRing}>
              <View style={st.avatar}>
                {headerAvatarUri ? (
                  <Image source={{ uri: headerAvatarUri }} style={st.avatarImage} />
                ) : (
                  <Text style={st.avatarInitial}>{headerInitial}</Text>
                )}
              </View>
            </View>

            <View style={st.headerTextWrap}>
              <Text style={st.headerTitle} numberOfLines={1}>
                {headerName}
              </Text>
              <Text style={st.headerSubtitle} numberOfLines={1}>
                {sellerId ? "Souma Market" : "Marketplace chat"}
              </Text>
            </View>
          </View>

          <Pressable
            style={st.headerButton}
            hitSlop={8}
            onPress={() => {
              // Reserved for chat options / report action.
            }}
          >
            <MoreHorizontal size={rs.sx(19)} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* Messages */}
        {conversationId ? (
          <View style={st.listWrap}>
            <FlatList
              ref={flatListRef}
              data={loading ? [] : listData}
              keyExtractor={(item) => item.id}
              renderItem={renderListItem}
              ListEmptyComponent={renderEmpty}
              contentContainerStyle={[
                st.listContent,
                (loading || listData.length === 0) && st.listEmptyContent,
              ]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={
                Platform.OS === "ios" ? "interactive" : "on-drag"
              }
              onScroll={handleScroll}
              scrollEventThrottle={16}
              onContentSizeChange={handleContentSizeChange}
              onLayout={handleListLayout}
              initialNumToRender={18}
              maxToRenderPerBatch={12}
              windowSize={11}
              removeClippedSubviews={Platform.OS === "android"}
            />

            <Animated.View
              pointerEvents={showFab ? "auto" : "none"}
              style={[
                st.fab,
                {
                  opacity: fabAnim,
                  transform: [
                    {
                      translateY: fabAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [14, 0],
                      }),
                    },
                    {
                      scale: fabAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.8, 1],
                      }),
                    },
                  ],
                },
              ]}
            >
              <Pressable
                onPress={handleFabPress}
                style={StyleSheet.absoluteFill}
                hitSlop={6}
              >
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    { alignItems: "center", justifyContent: "center" },
                  ]}
                >
                  <ChevronDown size={rs.sx(22)} color={theme.primary} />
                </View>
              </Pressable>

              {newCount > 0 ? (
                <View style={st.fabBadge} pointerEvents="none">
                  <Text style={st.fabBadgeText}>
                    {newCount > 99 ? "99+" : newCount}
                  </Text>
                </View>
              ) : null}
            </Animated.View>
          </View>
        ) : (
          renderNoConversation()
        )}

        {/* Composer */}
        <Composer
          theme={theme}
          st={st}
          rs={rs}
          insets={insets}
          disabled={!conversationId}
          pendingProduct={pendingProduct}
          onRemoveProduct={removePendingProduct}
          onSend={sendMessage}
          onSendAudio={sendAudioMessage}
          keyboardHeight={keyboardHeight}
        />
      </KeyboardAvoidingView>
    </View>
  );
}