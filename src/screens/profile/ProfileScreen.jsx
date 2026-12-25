import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  FlatList,
  I18nManager,
  Image,
  ImageBackground,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";

import {
  BadgeCheck,
  Check,
  ChevronRight,
  Eye,
  Globe,
  Heart,
  LogOut,
  Mail,
  MapPin,
  MessageCircleCheck,
  Package,
  Phone,
  Plus,
  QrCode,
  Settings2,
  Share2,
  Camera,
  User as UserIcon,
  X,
} from "lucide-react-native";
import api from "../../api/client";
import { media_URL } from "../../constants/config";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";

import i18n from "../../i18n";
import QRCode from "react-native-qrcode-svg";

import headerBg from "../../../assets/images/headerbg.jpg";

const PUBLIC_PROFILE_URL = "http://192.168.8.28:8000";

/* ──────────────────────────────────────────────────────────────
   Font
   ────────────────────────────────────────────────────────────── */
const font = "gbold";

/* ──────────────────────────────────────────────────────────────
   Palette (unchanged)
   ────────────────────────────────────────────────────────────── */
const PRIMARY = "#2563EB";
const PRIMARY_DARK = "#1D4ED8";
const PRIMARY_DEEP = "#0A2E9E";
const SKY = "#38A3FF";
const SKY_SOFT = "#7DD3FC";
const BLUE_SOFT = "#EFF6FF";
const BLUE_TINT = "#DBEAFE";

const PAGE_BG = "#F3F6FD";
const WHITE = "#FFFFFF";

const INK = "#0B1B3A";
const INK_SOFT = "#2F4170";
const MUTED = "#64748B";
const BORDER = "rgba(11, 27, 58, 0.08)";

const ONLINE = "#22C55E";
const RED = "#DC2626";

const HERO_GRADIENT = [PRIMARY_DEEP, PRIMARY_DARK, SKY];
const CTA_GRADIENT = [PRIMARY_DARK, SKY];
const GLASS = "rgba(255,255,255,0.16)";
const GLASS_BORDER = "rgba(255,255,255,0.28)";
const ON_HERO = "#FFFFFF";
const ON_HERO_SOFT = "rgba(255,255,255,0.82)";

/* ── Layout constants ── */
const PAGE_PADDING = 18;
const SHEET_RADIUS = 34;
const AVATAR = 96;
const AVATAR_RING = 5;
const AVATAR_OUTER = AVATAR + AVATAR_RING * 2;
const AVATAR_ZONE = AVATAR_OUTER + 10;
const TOP_BAR_CONTENT = 42;

/* ── Settings-row layout constants ── */
const ROW_ICON_COL = 30; // fixed icon column so every text block lines up
const ROW_GAP = 18; // gap between icon column and text block

/* ── Avatar upload limits ── */
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB

const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const buildMediaUrl = (mediaItem) => {
  if (!mediaItem) return null;
  if (mediaItem.path) {
    const base = media_URL?.endsWith("/")
      ? media_URL.slice(0, -1)
      : media_URL || "";
    const cleanPath = mediaItem.path.startsWith("/")
      ? mediaItem.path.slice(1)
      : mediaItem.path;
    return `${base}/storage/${cleanPath}`;
  }
  if (mediaItem.url) {
    return mediaItem.url
      .replace("localhost", "192.168.8.2")
      .replace("127.0.0.1", "192.168.8.2");
  }
  return null;
};

const getFirstImage = (product) => {
  if (!product?.media || product.media.length === 0) return null;
  const firstImage =
    product.media.find((m) => m.type === "image") || product.media[0];
  return buildMediaUrl(firstImage);
};

const MIME_BY_EXT = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

const resolveAssetMime = (asset) => {
  if (asset?.mimeType?.startsWith("image/")) return asset.mimeType;
  const ext = (asset?.fileName || asset?.uri || "")
    .split("?")[0]
    .split(".")
    .pop()
    ?.toLowerCase();
  return MIME_BY_EXT[ext] || "image/jpeg";
};

const resolveAssetName = (asset, mime) => {
  if (asset?.fileName) return asset.fileName;
  const ext = mime.split("/")[1] || "jpg";
  return `avatar-${Date.now()}.${ext}`;
};

const isEmailValid = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());

const isPhoneValid = (value) => {
  const digits = String(value || "").replace(/[^\d]/g, "");
  return digits.length === 0 || digits.length >= 6;
};

const LANGUAGES = [
  { code: "en", key: "profile.english", label: "English" },
  { code: "fr", key: "profile.french", label: "Français" },
  { code: "ar", key: "profile.arabic", label: "العربية" },
];

const devLog = (...args) => {
  if (__DEV__) console.log(...args);
};

/* ------------------------------------------------------------------ */
/* Small presentational pieces                                         */
/* ------------------------------------------------------------------ */
function GradientButton({
  onPress,
  disabled,
  loading,
  icon: Icon,
  label,
  style,
  height = 54,
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={disabled}
      style={[disabled && styles.disabled, style]}
    >
      <LinearGradient
        colors={CTA_GRADIENT}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradBtn, { height }]}
      >
        {loading ? (
          <ActivityIndicator color={WHITE} />
        ) : (
          <>
            {Icon ? <Icon size={18} color={WHITE} strokeWidth={2.5} /> : null}
            <Text style={styles.gradBtnText}>{label}</Text>
          </>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
}

function SheetHeader({ title, subtitle, onClose, theme }) {
  return (
    <>
      <View style={[styles.sheetHandle, { backgroundColor: theme.border }]} />
      <View style={styles.sheetHeader}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.sheetTitle, { color: theme.titleText }]}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.sheetSubtitle, { color: theme.mutedText }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={onClose}
          hitSlop={8}
          style={({ pressed }) => [
            styles.closeButton,
            { backgroundColor: theme.blueSoft, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <X size={18} color={theme.primary} strokeWidth={2.6} />
        </Pressable>
      </View>
    </>
  );
}

function Field({ label, icon: Icon, theme, error, ...inputProps }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.bodyText }]}>
        {label}
      </Text>
      <View
        style={[
          styles.fieldBox,
          {
            backgroundColor: theme.fieldBg,
            borderColor: error
              ? RED
              : focused
              ? theme.primary
              : theme.fieldBorder,
          },
        ]}
      >
        <Icon
          size={17}
          color={error ? RED : focused ? theme.primary : theme.mutedText}
        />
        <TextInput
          {...inputProps}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.fieldInput, { color: theme.titleText }]}
          placeholderTextColor={theme.mutedText}
          selectionColor={theme.primary}
        />
      </View>
      {error ? (
        <Text style={styles.fieldError} numberOfLines={2}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/* Centered, small group heading ("Personal info", "Settings") */
function GroupLabel({ title, theme, first }) {
  return (
    <Text
      style={[
        styles.groupLabel,
        { color: theme.bodyText },
        first && styles.groupLabelFirst,
      ]}
    >
      {title}
    </Text>
  );
}

/* Hairline divider between groups of rows */
function RowDivider({ theme }) {
  return <View style={[styles.rowDivider, { backgroundColor: theme.lightLine }]} />;
}

/*
  InfoRow — "label on top, value below" row with a chevron.
  [icon]  Your name                        >
          Babatunde Yusuf
*/
function InfoRow({ icon: Icon, label, value, placeholder, onPress, theme }) {
  const hasValue = Boolean(value);
  return (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={onPress}
      style={styles.row}
    >
      <View style={styles.rowIcon}>
        <Icon size={26} color={theme.titleText} strokeWidth={1.6} />
      </View>
      <View style={styles.rowText}>
        <Text
          style={[styles.infoLabel, { color: theme.mutedText }]}
          numberOfLines={1}
        >
          {label}
        </Text>
        <Text
          style={[
            styles.infoValue,
            { color: hasValue ? theme.titleText : theme.mutedText },
          ]}
          numberOfLines={1}
        >
          {hasValue ? value : placeholder}
        </Text>
      </View>
      <ChevronRight
        size={18}
        color={theme.titleText}
        strokeWidth={2.4}
        style={styles.rtlFlip}
      />
    </TouchableOpacity>
  );
}

/*
  SettingRow — "title on top, small bold subtitle below" row.
  Trailing element is a chevron by default, or a Switch when
  `onSwitchChange` is supplied.
  [icon]  Allow Face ID                 (o )
          Use Face ID to enter the app
*/
function SettingRow({
  icon: Icon,
  title,
  subtitle,
  onPress,
  theme,
  switchValue,
  onSwitchChange,
}) {
  const isSwitch = typeof onSwitchChange === "function";

  const content = (
    <>
      <View style={styles.rowIcon}>
        <Icon size={26} color={theme.titleText} strokeWidth={1.6} />
      </View>
      <View style={styles.rowText}>
        <Text
          style={[styles.settingTitle, { color: theme.titleText }]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.settingSubtitle, { color: theme.mutedText }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {isSwitch ? (
        <Switch
          value={!!switchValue}
          onValueChange={onSwitchChange}
          trackColor={{ false: theme.switchOff, true: theme.primary }}
          thumbColor={WHITE}
          ios_backgroundColor={theme.switchOff}
        />
      ) : (
        <ChevronRight
          size={18}
          color={theme.titleText}
          strokeWidth={2.4}
          style={styles.rtlFlip}
        />
      )}
    </>
  );

  if (isSwitch) {
    return <View style={styles.row}>{content}</View>;
  }

  return (
    <TouchableOpacity activeOpacity={0.6} onPress={onPress} style={styles.row}>
      {content}
    </TouchableOpacity>
  );
}

function SectionTitle({ title, subtitle, count, theme }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <View style={styles.sectionTitleRow}>
          <View style={[styles.sectionBar, { backgroundColor: theme.primary }]} />
          <Text style={[styles.sectionTitle, { color: theme.titleText }]}>
            {title}
          </Text>
        </View>
        {subtitle ? (
          <Text
            style={[styles.sectionSubtitle, { color: theme.mutedText }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {count !== undefined ? (
        <View style={[styles.countPill, { backgroundColor: theme.blueSoft }]}>
          <Text style={[styles.countText, { color: theme.blueText }]}>
            {count}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function ProductTile({
  image,
  name,
  price,
  topStart,
  topEnd,
  onPress,
  theme,
  size,
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      style={[
        styles.tile,
        { width: size.w, height: size.h, backgroundColor: theme.blueTint },
      ]}
    >
      {image ? (
        <Image source={{ uri: image }} style={styles.fill} resizeMode="cover" />
      ) : (
        <View style={[styles.fill, styles.center]}>
          <Package size={30} color={theme.blueText} />
        </View>
      )}

      <LinearGradient
        pointerEvents="none"
        colors={["rgba(10,46,158,0)", "rgba(10,46,158,0.55)", "rgba(6,24,84,0.92)"]}
        locations={[0.4, 0.72, 1]}
        style={StyleSheet.absoluteFill}
      />

      {topStart ? <View style={styles.tileTopStart}>{topStart}</View> : null}
      {topEnd ? <View style={styles.tileTopEnd}>{topEnd}</View> : null}

      <View style={styles.tileOverlay} pointerEvents="none">
        <Text style={styles.tileName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.tilePrice} numberOfLines={1}>
          {price}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function FadeInUp({ delay = 0, distance = 18, style, children }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 520,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [anim, delay]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [distance, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

function SkeletonRow({ size, theme }) {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={styles.skeletonRow}>
      {[0, 1, 2].map((i) => (
        <Animated.View
          key={i}
          style={[
            styles.tile,
            {
              width: size.w,
              height: size.h,
              backgroundColor: theme.blueTint,
              opacity: pulse,
            },
          ]}
        >
          <View style={styles.skelBars}>
            <View
              style={[styles.skelBar, { width: "70%", backgroundColor: theme.border }]}
            />
            <View
              style={[styles.skelBar, { width: "40%", backgroundColor: theme.border }]}
            />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

function QrCorners({ color, size = 26, thickness = 4, radius = 10 }) {
  const base = { position: "absolute", width: size, height: size, borderColor: color };
  return (
    <>
      <View
        style={[
          base,
          { top: 0, left: 0, borderTopWidth: thickness, borderLeftWidth: thickness, borderTopLeftRadius: radius },
        ]}
      />
      <View
        style={[
          base,
          { top: 0, right: 0, borderTopWidth: thickness, borderRightWidth: thickness, borderTopRightRadius: radius },
        ]}
      />
      <View
        style={[
          base,
          { bottom: 0, left: 0, borderBottomWidth: thickness, borderLeftWidth: thickness, borderBottomLeftRadius: radius },
        ]}
      />
      <View
        style={[
          base,
          { bottom: 0, right: 0, borderBottomWidth: thickness, borderRightWidth: thickness, borderBottomRightRadius: radius },
        ]}
      />
    </>
  );
}

function AvatarCircle({ uri, initial, size, fontSize }) {
  const common = { width: size, height: size, borderRadius: size / 2 };
  if (uri) {
    return <Image source={{ uri }} style={common} resizeMode="cover" />;
  }
  return (
    <LinearGradient
      colors={[PRIMARY_DEEP, PRIMARY]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[common, styles.center]}
    >
      <Text style={[styles.avatarText, { fontSize, fontFamily: font }]}>
        {initial}
      </Text>
    </LinearGradient>
  );
}

function QrModal({ visible, onClose, theme, user, avatarUri, url, initial, width, t }) {
  const scale = useRef(new Animated.Value(0.9)).current;
  const qrSize = clamp(Math.round(width * 0.56), 170, 230);

  useEffect(() => {
    if (visible) {
      scale.setValue(0.9);
      Animated.spring(scale, {
        toValue: 1,
        friction: 7,
        tension: 80,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, scale]);

  const handleShare = async () => {
    if (!url) return;
    try {
      await Share.share({ message: url, url });
    } catch (error) {
      devLog("SHARE PROFILE ERROR:", error);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={[styles.qrOverlay, { backgroundColor: theme.modalOverlay }]}
        onPress={onClose}
      >
        <Pressable onPress={() => {}} style={styles.qrCardWrap}>
          <Animated.View
            style={[
              styles.qrCard,
              {
                backgroundColor: theme.surface,
                shadowColor: theme.shadow,
                transform: [{ scale }],
              },
            ]}
          >
            <LinearGradient
              colors={HERO_GRADIENT}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.qrBanner}
            >
              <View
                style={[
                  styles.shape,
                  {
                    width: 180,
                    height: 180,
                    borderRadius: 90,
                    top: -70,
                    end: -50,
                    backgroundColor: "rgba(255,255,255,0.12)",
                  },
                ]}
              />
              <View
                style={[
                  styles.shape,
                  {
                    width: 90,
                    height: 90,
                    borderRadius: 45,
                    top: 30,
                    start: -30,
                    borderWidth: 8,
                    borderColor: "rgba(255,255,255,0.20)",
                  },
                ]}
              />

              <Pressable
                onPress={onClose}
                hitSlop={8}
                style={({ pressed }) => [styles.qrClose, { opacity: pressed ? 0.7 : 1 }]}
                accessibilityLabel={t("common.close", { defaultValue: "Close" })}
              >
                <X size={18} color={WHITE} />
              </Pressable>

              <Text style={styles.qrBannerTitle}>
                {t("profile.myQrCode", { defaultValue: "My QR code" })}
              </Text>
            </LinearGradient>

            <View style={styles.qrAvatarWrap}>
              <View style={[styles.qrAvatarRing, { backgroundColor: theme.surface }]}>
                <AvatarCircle uri={avatarUri} initial={initial} size={76} fontSize={28} />
              </View>
            </View>

            <Text style={[styles.qrName, { color: theme.titleText }]} numberOfLines={1}>
              {user?.name || "User"}
            </Text>
            {user?.city ? (
              <View style={[styles.cityChip, { backgroundColor: theme.blueChip }]}>
                <MapPin size={12} color={theme.blueText} strokeWidth={2.6} />
                <Text style={[styles.cityChipText, { color: theme.blueText }]}>
                  {user.city}
                </Text>
              </View>
            ) : null}

            <View style={styles.qrFrameOuter}>
              <QrCorners color={theme.primary} />
              <View style={styles.qrFrameInner}>
                {url ? (
                  <QRCode
                    value={url}
                    size={qrSize}
                    ecl="H"
                    quietZone={6}
                    color={INK}
                    backgroundColor={WHITE}
                  />
                ) : (
                  <View
                    style={{
                      width: qrSize,
                      height: qrSize,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ActivityIndicator color={theme.primary} />
                  </View>
                )}
              </View>
            </View>

            <Text style={[styles.qrHint, { color: theme.mutedText }]}>
              {t("profile.qrHint", {
                defaultValue: "Scan this code to open your public profile",
              })}
            </Text>

            <View style={styles.qrActions}>
              <GradientButton
                onPress={handleShare}
                disabled={!url}
                icon={Share2}
                label={t("profile.shareProfile", { defaultValue: "Share profile" })}
                height={52}
              />
              <TouchableOpacity
                style={styles.qrSecondaryBtn}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Text style={[styles.cancelText, { color: theme.bodyText }]}>
                  {t("common.close", { defaultValue: "Close" })}
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */
export default function ProfileScreen({ navigation }) {
  const { t } = useTranslation();
  const { colors, isDark } = useTheme();
  const { user, token, updateUser, logout } = useAuth();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const publicProfileUrl = user?.id ? `${PUBLIC_PROFILE_URL}/u/${user.id}` : "";

  /* ---- Geometry ---- */
  const SPACER = insets.top + 220;
  const HEADER_H = SPACER + 340;
  const TOP_BAR_H = insets.top + 8 + TOP_BAR_CONTENT + 10;
  const tile = {
    w: clamp(Math.round(width * 0.4), 140, 190),
    h: clamp(Math.round(width * 0.4), 140, 190) * 1.3,
  };

  /* ---- Scroll-driven animation ---- */
  const scrollY = useRef(new Animated.Value(0)).current;

  const avatarScale = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    Animated.spring(avatarScale, {
      toValue: 1,
      friction: 5,
      tension: 70,
      useNativeDriver: true,
    }).start();
  }, [avatarScale]);

  const headerTranslate = scrollY.interpolate({
    inputRange: [0, SPACER],
    outputRange: [0, -SPACER * 0.5],
    extrapolateLeft: "clamp",
  });

  const welcomeOpacity = scrollY.interpolate({
    inputRange: [0, SPACER * 0.45],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const welcomeShift = scrollY.interpolate({
    inputRange: [0, SPACER * 0.45],
    outputRange: [0, -14],
    extrapolate: "clamp",
  });

  const barOpacity = scrollY.interpolate({
    inputRange: [SPACER - 110, SPACER - 30],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  /* ---- Theme bundle ---- */
  const theme = useMemo(
    () => ({
      pageBg: isDark ? colors.background : WHITE,
      surface: isDark ? colors.surface : WHITE,
      border: isDark ? colors.border : BORDER,

      primary: isDark ? "#3B82F6" : PRIMARY,
      blueText: isDark ? "#93C5FD" : PRIMARY_DARK,
      blueSoft: isDark ? "rgba(59,130,246,0.16)" : BLUE_SOFT,
      blueTint: isDark ? "rgba(59,130,246,0.22)" : BLUE_TINT,
      blueChip: isDark ? "rgba(59,130,246,0.20)" : BLUE_TINT,

      titleText: isDark ? colors.text : INK,
      bodyText: isDark ? colors.textSecondary : INK_SOFT,
      mutedText: isDark ? colors.inactive : MUTED,

      cardBorder: isDark ? "rgba(255,255,255,0.07)" : BORDER,
      shadow: isDark ? "#000000" : PRIMARY_DARK,
      lightLine: isDark ? "rgba(255,255,255,0.08)" : "rgba(11,27,58,0.07)",

      switchOff: isDark ? "rgba(255,255,255,0.22)" : "#6B7280",

      barBg: isDark ? "#06164F" : PRIMARY_DEEP,

      fieldBg: isDark ? colors.surfaceSecondary : PAGE_BG,
      fieldBorder: isDark ? colors.border : BLUE_TINT,

      modalOverlay: isDark ? "rgba(0,0,0,0.75)" : "rgba(6,24,84,0.55)",
    }),
    [colors, isDark]
  );

  /* ---- State ---- */
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [updateLoading, setUpdateLoading] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarVersion, setAvatarVersion] = useState(0);

  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);

  const [likedProducts, setLikedProducts] = useState([]);
  const [likedLoading, setLikedLoading] = useState(false);

  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState(i18n.language || "en");

  const [qrModalVisible, setQrModalVisible] = useState(false);

  const avatarUploadingRef = useRef(false);
  const avatarAbortRef = useRef(null);

  /* Sync form with auth user */
  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setPhone(user.phone || "");
      setCity(user.city || "");
    }
  }, [user]);

  useEffect(() => {
    if (modalVisible && user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setPhone(user.phone || "");
      setCity(user.city || "");
      setFormErrors({});
    }
  }, [modalVisible, user]);

  useEffect(() => {
    const handler = (lng) => setCurrentLanguage(lng);
    i18n.on("languageChanged", handler);
    return () => i18n.off("languageChanged", handler);
  }, []);

  useEffect(() => {
    return () => {
      if (avatarAbortRef.current) {
        try {
          avatarAbortRef.current.abort();
        } catch (_) {}
        avatarAbortRef.current = null;
      }
    };
  }, []);

  /* ---- Data ---- */
  const fetchMyProducts = useCallback(async () => {
    try {
      setProductsLoading(true);
      const response = await api.get("/my-products");
      const list = response.data?.products || [];
      setProducts(Array.isArray(list) ? list : []);
    } catch (error) {
      devLog("MY PRODUCTS ERROR:", error.response?.data || error.message);
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const fetchLikedProducts = useCallback(async () => {
    try {
      setLikedLoading(true);
      const response = await api.get("/my-liked-products");
      const list = response.data?.products || [];
      setLikedProducts(Array.isArray(list) ? list : []);
    } catch (error) {
      devLog("LIKED PRODUCTS ERROR:", error.response?.data || error.message);
    } finally {
      setLikedLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      fetchMyProducts();
      fetchLikedProducts();
    }
  }, [token, fetchMyProducts, fetchLikedProducts]);

  const onRefresh = useCallback(() => {
    fetchMyProducts();
    fetchLikedProducts();
  }, [fetchMyProducts, fetchLikedProducts]);

  /* ---- Avatar upload ---- */
  const uploadAvatar = useCallback(
    async (asset) => {
      if (avatarUploadingRef.current) return;
      avatarUploadingRef.current = true;
      setAvatarLoading(true);

      const previousPreview = avatarPreview;
      setAvatarPreview(asset.uri);

      const mime = resolveAssetMime(asset);
      const fileName = resolveAssetName(asset, mime);

      const formData = new FormData();
      formData.append("_method", "PUT");
      formData.append("avatar", {
        uri: asset.uri,
        name: fileName,
        type: mime,
      });

      const controller = new AbortController();
      avatarAbortRef.current = controller;

      try {
        const response = await api.post("/UpdateProfile", formData, {
          headers: {
            Accept: "application/json",
            "Content-Type": "multipart/form-data",
          },
          signal: controller.signal,
          transformRequest: (d) => d,
        });

        const updatedUser = response.data?.user;
        if (updatedUser) {
          updateUser(updatedUser);
        }

        setAvatarVersion((v) => v + 1);
        devLog("AVATAR UPLOAD SUCCESS");
      } catch (error) {
        if (error?.name === "AbortError" || error?.code === "ERR_CANCELED") {
          devLog("AVATAR UPLOAD ABORTED");
          setAvatarPreview(previousPreview);
          return;
        }

        devLog(
          "AVATAR UPLOAD ERROR:",
          error.response?.data || error.message
        );

        setAvatarPreview(previousPreview);

        const serverErrors = error.response?.data?.errors;
        const serverMsg =
          (serverErrors && Object.values(serverErrors).flat().join("\n")) ||
          error.response?.data?.message;

        Alert.alert(
          t("common.error"),
          serverMsg || t("profile.avatarUploadFailed", {
            defaultValue: "Could not update your avatar. Please try again.",
          })
        );
      } finally {
        if (avatarAbortRef.current === controller) {
          avatarAbortRef.current = null;
        }
        avatarUploadingRef.current = false;
        setAvatarLoading(false);
      }
    },
    [avatarPreview, t, updateUser]
  );

  const pickAvatar = useCallback(async () => {
    if (avatarLoading) return;

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          t("common.error"),
          t("profile.galleryPermissionRequired", {
            defaultValue: "Gallery permission is required to choose a photo.",
          })
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
        exif: false,
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];

      const size = asset.fileSize ?? asset.size ?? 0;
      if (size && size > MAX_AVATAR_BYTES) {
        Alert.alert(
          t("common.error"),
          t("profile.avatarTooLarge", {
            defaultValue: "Please choose an image under 5 MB.",
          })
        );
        return;
      }

      await uploadAvatar(asset);
    } catch (error) {
      devLog("PICK AVATAR ERROR:", error);
    }
  }, [avatarLoading, t, uploadAvatar]);

  /* ---- Edit profile ---- */
  const validateForm = useCallback(() => {
    const errs = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      errs.name = t("profile.errors.nameRequired", {
        defaultValue: "Name is required.",
      });
    } else if (trimmedName.length < 2) {
      errs.name = t("profile.errors.nameTooShort", {
        defaultValue: "Name is too short.",
      });
    }

    if (trimmedEmail && !isEmailValid(trimmedEmail)) {
      errs.email = t("profile.errors.emailInvalid", {
        defaultValue: "Enter a valid email address.",
      });
    }

    if (!isPhoneValid(phone)) {
      errs.phone = t("profile.errors.phoneInvalid", {
        defaultValue: "Enter a valid phone number.",
      });
    }

    return errs;
  }, [name, email, phone, t]);

  const isFormDirty = useMemo(() => {
    if (!user) return false;
    return (
      name.trim() !== (user.name || "").trim() ||
      email.trim() !== (user.email || "").trim() ||
      phone.trim() !== (user.phone || "").trim() ||
      city.trim() !== (user.city || "").trim()
    );
  }, [user, name, email, phone, city]);

  const canSave = isFormDirty && !updateLoading;

  const openEditProfile = useCallback(() => {
    setModalVisible(true);
  }, []);

  const closeEditProfile = useCallback(() => {
    setModalVisible(false);
    setFormErrors({});
  }, []);

  const updateProfile = useCallback(async () => {
    if (updateLoading) return;

    const errs = validateForm();
    setFormErrors(errs);

    if (Object.keys(errs).length > 0) {
      Alert.alert(
        t("common.error"),
        Object.values(errs).join("\n")
      );
      return;
    }

    if (!isFormDirty) {
      closeEditProfile();
      return;
    }

    try {
      setUpdateLoading(true);

      const payload = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        city: city.trim(),
      };

      const response = await api.put("/UpdateProfile", payload);
      const updatedUser = response.data?.user;

      if (updatedUser) {
        updateUser(updatedUser);
      }

      closeEditProfile();
      Alert.alert(
        t("common.success"),
        t("profile.profileUpdated", { defaultValue: "Profile updated." })
      );
    } catch (error) {
      devLog(
        "UPDATE PROFILE ERROR:",
        error.response?.data || error.message
      );

      const serverErrors = error.response?.data?.errors;
      if (serverErrors) {
        const mapped = {};
        Object.keys(serverErrors).forEach((field) => {
          if (["name", "email", "phone", "city"].includes(field)) {
            mapped[field] = serverErrors[field].join("\n");
          }
        });
        setFormErrors(mapped);

        Alert.alert(
          t("common.error"),
          Object.values(serverErrors).flat().join("\n")
        );
      } else {
        Alert.alert(
          t("common.error"),
          error.response?.data?.message ||
            t("profile.failedToUpdate", {
              defaultValue: "Failed to update profile.",
            })
        );
      }
    } finally {
      setUpdateLoading(false);
    }
  }, [
    updateLoading,
    validateForm,
    t,
    isFormDirty,
    name,
    email,
    phone,
    city,
    updateUser,
    closeEditProfile,
  ]);

  const changeLanguage = useCallback(async (code) => {
    try {
      await i18n.changeLanguage(code);
      await AsyncStorage.setItem("language", code);
      setCurrentLanguage(code);
      setLanguageModalVisible(false);
    } catch (error) {
      devLog("CHANGE LANGUAGE ERROR:", error);
    }
  }, []);

  const handleLogout = useCallback(() => {
    Alert.alert(t("profile.logout"), t("profile.logoutConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("profile.logout"), style: "destructive", onPress: logout },
    ]);
  }, [t, logout]);

  /* ---- Status helpers ---- */
  const getTileStatus = (status) => {
    switch (status?.toLowerCase()) {
      case "sold":
        return { bg: "rgba(11,27,58,0.85)", text: WHITE };
      case "active":
      case "available":
        return { bg: ONLINE, text: WHITE };
      default:
        return { bg: "rgba(255,255,255,0.92)", text: INK };
    }
  };

  const getStatusLabel = (status) => {
    const key = String(status || "").toLowerCase();
    if (key === "sold") return t("products.status.sold");
    if (key === "reserved") return t("products.status.reserved");
    if (key === "active" || key === "available")
      return t("products.status.available");
    return status || "";
  };

  /* ---- Derived ---- */
  const soldCount = products.filter((p) => p.status === "sold").length;
  const activeCount = products.filter(
    (p) => p.status === "active" || p.status === "available"
  ).length;

  const currentLanguageLabel =
    LANGUAGES.find((l) => l.code === currentLanguage)?.label ||
    currentLanguage.toUpperCase();

  const initial = user?.name ? user.name.charAt(0).toUpperCase() : "U";

  const avatarUri = useMemo(() => {
    if (avatarPreview) return avatarPreview;

    const remote =
      user?.avatar_url ||
      (user?.avatar
        ? `${media_URL.replace(/\/$/, "")}/storage/${user.avatar.replace(/^\//, "")}`
        : user?.photo || null);

    if (!remote) return null;

    if (avatarVersion === 0) return remote;
    const sep = remote.includes("?") ? "&" : "?";
    return `${remote}${sep}v=${avatarVersion}`;
  }, [avatarPreview, user, avatarVersion]);

  const statItems = [
    { key: "products", value: products.length, label: t("profile.products") },
    { key: "active", value: activeCount, label: t("profile.active") },
    { key: "sold", value: soldCount, label: t("profile.sold") },
  ];

  /* ---------------------------------------------------------------- */
  /* Renderers                                                         */
  /* ---------------------------------------------------------------- */
  const cardStyle = {
    backgroundColor: theme.blueSoft,
    borderColor: "transparent",
    shadowColor: "transparent",
  };

  const renderMyProduct = ({ item }) => {
    const status = getTileStatus(item.status);
    return (
      <ProductTile
        theme={theme}
        size={tile}
        image={getFirstImage(item)}
        name={item.name}
        price={`${item.price} ${t("common.currency")}`}
        onPress={() => navigation.navigate("MyProductDetails", { product: item })}
        topStart={
          <View style={[styles.chip, { backgroundColor: status.bg }]}>
            <Text style={[styles.chipText, { color: status.text }]}>
              {getStatusLabel(item.status)}
            </Text>
          </View>
        }
        topEnd={
          <View style={[styles.chip, styles.chipGlass]}>
            <Eye size={11} color={WHITE} />
            <Text style={[styles.chipText, { color: WHITE }]}>
              {item.views_count ?? 0}
            </Text>
          </View>
        }
      />
    );
  };

  const renderLikedProduct = ({ item }) => (
    <ProductTile
      theme={theme}
      size={tile}
      image={getFirstImage(item)}
      name={item.name}
      price={`${item.price} ${t("common.currency")}`}
      onPress={() => navigation.navigate("ProductDetails", { productId: item.id })}
      topEnd={
        <View style={[styles.chip, styles.chipGlass]}>
          <Heart size={11} color={WHITE} fill={RED} />
          <Text style={[styles.chipText, { color: WHITE }]}>
            {item.likes_count ?? 0}
          </Text>
        </View>
      }
    />
  );

  const renderEmpty = ({ icon: Icon, iconColor, title, text, action }) => (
    <View style={[styles.empty, styles.emptyCard, cardStyle]}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.blueSoft }]}>
        <Icon size={24} color={iconColor || theme.blueText} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.titleText }]}>{title}</Text>
      <Text style={[styles.emptyText, { color: theme.mutedText }]}>{text}</Text>
      {action}
    </View>
  );

  const renderLoading = () => <SkeletonRow size={tile} theme={theme} />;

  const renderTileRow = (data, renderItem, keyPrefix) => (
    <FlatList
      data={data}
      horizontal
      keyExtractor={(item) => `${keyPrefix}-${item.id}`}
      renderItem={(info) => (
        <FadeInUp delay={Math.min(info.index, 6) * 70} distance={14}>
          {renderItem(info)}
        </FadeInUp>
      )}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.tileRow}
      ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
      decelerationRate="fast"
    />
  );

  const renderProductsContent = () => {
    if (productsLoading && products.length === 0) return renderLoading();

    if (products.length === 0) {
      return (
        <View style={styles.padded}>
          {renderEmpty({
            icon: Package,
            title: t("profile.noProductsYet"),
            text: t("profile.noProductsSub"),
            action: (
              <GradientButton
                onPress={() => { navigation.navigate("Create"); }}
                icon={Plus}
                label={t("profile.addProduct")}
                height={46}
                style={styles.emptyCta}
              />
            ),
          })}
        </View>
      );
    }

    return renderTileRow(products, renderMyProduct, "mine");
  };

  const renderLikedContent = () => {
    if (likedLoading && likedProducts.length === 0) return renderLoading();

    if (likedProducts.length === 0) {
      return (
        <View style={styles.padded}>
          {renderEmpty({
            icon: Heart,
            iconColor: RED,
            title: t("profile.noLikedYet"),
            text: t("profile.tapHeartToSave"),
          })}
        </View>
      );
    }

    return renderTileRow(likedProducts, renderLikedProduct, "liked");
  };

  const notSet = t("profile.notSet", { defaultValue: "Not set" });

  /* ---------------------------------------------------------------- */
  /* Render                                                            */
  /* ---------------------------------------------------------------- */
  return (
    <View style={[styles.container, { backgroundColor: theme.pageBg }]}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      <Animated.View
        pointerEvents="none"
        style={[
          styles.header,
          {
            height: HEADER_H,
            backgroundColor: PRIMARY_DEEP,
            transform: [{ translateY: headerTranslate }],
          },
        ]}
      >
        <ImageBackground
          source={headerBg}
          resizeMode="cover"
          style={{ height: SPACER + 90 }}
        >
          <LinearGradient
            colors={[
              "rgba(10,46,158,0.78)",
              "rgba(29,78,216,0.62)",
              "rgba(56,163,255,0.36)",
            ]}
            locations={[0, 0.55, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={["rgba(6,24,84,0.55)", "rgba(6,24,84,0.15)", "rgba(6,24,84,0)"]}
            locations={[0, 0.55, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </ImageBackground>

        <Animated.View
          style={[
            styles.welcome,
            {
              top: insets.top + 84,
              opacity: welcomeOpacity,
              transform: [{ translateY: welcomeShift }],
            },
          ]}
        >
          <Text style={styles.welcomeTitle} numberOfLines={1}>
            {t("profile.myAccount")}
          </Text>
          <Text style={styles.welcomeSub} numberOfLines={2}>
            {t("profile.manageProfile")}
          </Text>
        </Animated.View>
      </Animated.View>

      <Animated.ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={productsLoading || likedLoading}
            onRefresh={onRefresh}
            tintColor={WHITE}
            colors={[PRIMARY]}
            progressBackgroundColor={WHITE}
            progressViewOffset={TOP_BAR_H}
          />
        }
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
      >
        <View style={{ height: SPACER }} pointerEvents="none" />

        <View style={{ height: AVATAR_ZONE }}>
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: AVATAR_OUTER / 2,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: theme.pageBg,
              borderTopLeftRadius: SHEET_RADIUS,
              borderTopRightRadius: SHEET_RADIUS,
            }}
          />

          <View style={styles.avatarWrap}>
            <Animated.View
              style={[
                styles.avatarRing,
                {
                  backgroundColor: theme.surface,
                  shadowColor: theme.shadow,
                  transform: [{ scale: avatarScale }],
                },
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={pickAvatar}
                disabled={avatarLoading}
                style={{ position: "relative" }}
                accessibilityRole="button"
                accessibilityLabel={t("profile.changeAvatar", {
                  defaultValue: "Change profile photo",
                })}
              >
                <AvatarCircle
                  uri={avatarUri}
                  initial={initial}
                  size={AVATAR}
                  fontSize={38}
                />

                {avatarLoading ? (
                  <View style={styles.avatarUploadOverlay}>
                    <ActivityIndicator size="small" color={WHITE} />
                  </View>
                ) : null}

                <View style={styles.avatarCameraButton}>
                  {avatarLoading ? (
                    <ActivityIndicator size="small" color={WHITE} />
                  ) : (
                    <Camera size={17} color={WHITE} strokeWidth={2.5} />
                  )}
                </View>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </View>

        <View
          style={[
            styles.sheetBody,
            { backgroundColor: theme.pageBg, minHeight: height - TOP_BAR_H },
          ]}
        >
          <FadeInUp delay={120} style={styles.identity}>
            <Text
              style={[styles.cardName, { color: theme.titleText }]}
              numberOfLines={1}
            >
              {user?.name || "User"}
            </Text>
            <View style={styles.emailRow}>
              <BadgeCheck size={14} color={theme.primary} strokeWidth={2.5} />
              <Text
                style={[styles.cardEmail, { color: theme.mutedText }]}
                numberOfLines={1}
              >
                {user?.email || ""}
              </Text>
            </View>
            {user?.city ? (
              <View style={[styles.cityChip, { backgroundColor: theme.blueChip }]}>
                <MapPin size={12} color={theme.blueText} strokeWidth={2.6} />
                <Text style={[styles.cityChipText, { color: theme.blueText }]}>
                  {user.city}
                </Text>
              </View>
            ) : null}

            <View style={styles.quickRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={openEditProfile}
                style={styles.quickPrimaryWrap}
              >
                <LinearGradient
                  colors={CTA_GRADIENT}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.quickPrimary}
                >
                  <Settings2 size={17} color={WHITE} strokeWidth={2.5} />
                  <Text style={styles.quickPrimaryText}>
                    {t("profile.personalInfo")}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setQrModalVisible(true)}
                style={[
                  styles.quickSquare,
                  { backgroundColor: theme.surface, borderColor: theme.cardBorder },
                ]}
                accessibilityLabel={t("profile.myQrCode", { defaultValue: "My QR code" })}
              >
                <QrCode size={20} color={theme.primary} strokeWidth={2.4} />
              </TouchableOpacity>
            </View>
          </FadeInUp>

          <FadeInUp delay={220} style={styles.padded}>
            <View style={[styles.statsCard, { borderColor: theme.lightLine }]}>
              {statItems.map((item, i) => (
                <React.Fragment key={item.key}>
                  {i > 0 && (
                    <View
                      style={[styles.statDivider, { backgroundColor: theme.lightLine }]}
                    />
                  )}
                  <View style={styles.stat}>
                    <Text style={[styles.statNumber, { color: theme.blueText }]}>
                      {item.value}
                    </Text>
                    <Text style={[styles.statLabel, { color: theme.mutedText }]}>
                      {item.label}
                    </Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </FadeInUp>

          {/* ───────── ACCOUNT: Personal info + Settings ───────── */}
          <FadeInUp delay={320} style={[styles.accountSection, styles.padded]}>
            

            <GroupLabel
              title={t("profile.settings", { defaultValue: "Settings" })}
              theme={theme}
            />

            <SettingRow
              icon={Globe}
              title={t("profile.language")}
              subtitle={currentLanguageLabel}
              onPress={() => setLanguageModalVisible(true)}
              theme={theme}
            />
            <SettingRow
              icon={MessageCircleCheck}
              title={t("profile.messages", { defaultValue: "Messages" })}
              subtitle={t("profile.messagesSub", {
                defaultValue: "Chat with buyers and sellers",
              })}
              onPress={() => navigation.navigate("ChatList")}
              theme={theme}
            />

            <RowDivider theme={theme} />

            <SettingRow
              icon={UserIcon}
              title={t("profile.publicProfile", { defaultValue: "Public profile" })}
              subtitle={t("profile.publicProfileSub", {
                defaultValue: "View and share your public profile",
              })}
              onPress={() => {
                if (!user?.id) return;
                navigation.navigate("PublicProfile", { userId: user.id });
              }}
              theme={theme}
            />
            <SettingRow
              icon={QrCode}
              title={t("profile.myQrCode", { defaultValue: "My QR code" })}
              subtitle={t("profile.myQrCodeSub", {
                defaultValue: "Let others scan to find your profile",
              })}
              onPress={() => setQrModalVisible(true)}
              theme={theme}
            />
          </FadeInUp>

          <FadeInUp delay={420} style={styles.section}>
            <View style={styles.padded}>
              <SectionTitle
                title={t("profile.myProducts")}
                subtitle={t("profile.sellingSub")}
                count={products.length}
                theme={theme}
              />
            </View>
            {renderProductsContent()}
          </FadeInUp>

          <FadeInUp delay={520} style={styles.section}>
            <View style={styles.padded}>
              <SectionTitle
                title={t("profile.likedProducts")}
                subtitle={t("profile.likedSub")}
                count={likedProducts.length}
                theme={theme}
              />
            </View>
            {renderLikedContent()}
          </FadeInUp>

          <Text style={[styles.versionText, { color: theme.mutedText }]}>
            {t("profile.appVersion")}
          </Text>
        </View>
      </Animated.ScrollView>

      <View
        pointerEvents="box-none"
        style={[styles.topBar, { height: TOP_BAR_H, paddingTop: insets.top + 8 }]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.topBarBg,
            { opacity: barOpacity },
          ]}
        >
          <LinearGradient
            colors={HERO_GRADIENT}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        <TouchableOpacity
          style={styles.barButton}
          activeOpacity={0.8}
          onPress={() => setLanguageModalVisible(true)}
          hitSlop={8}
        >
          <Globe size={19} color={ON_HERO} strokeWidth={2.4} />
        </TouchableOpacity>

        <Animated.Text
          style={[styles.barTitle, { opacity: barOpacity }]}
          numberOfLines={1}
        >
          {user?.name || t("profile.myAccount")}
        </Animated.Text>

        <TouchableOpacity
          style={styles.barButton}
          activeOpacity={0.8}
          onPress={handleLogout}
          hitSlop={8}
          accessibilityLabel={t("profile.logout")}
        >
          <LogOut size={18} color={ON_HERO} strokeWidth={2.4} />
        </TouchableOpacity>
      </View>

      <QrModal
        visible={qrModalVisible}
        onClose={() => setQrModalVisible(false)}
        theme={theme}
        user={user}
        avatarUri={avatarUri}
        url={publicProfileUrl}
        initial={initial}
        width={width}
        t={t}
      />

      {/* EDIT PROFILE SHEET */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeEditProfile}
      >
        <View style={[styles.overlay, { backgroundColor: theme.modalOverlay }]}>
          <View style={[styles.sheet, { backgroundColor: theme.surface }]}>
            <SheetHeader
              title={t("profile.personalInfo")}
              subtitle={t("profile.updateAccountInfo")}
              onClose={closeEditProfile}
              theme={theme}
            />

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Field
                theme={theme}
                icon={UserIcon}
                label={t("profile.fullName")}
                value={name}
                onChangeText={setName}
                placeholder={t("profile.namePlaceholder")}
                autoCapitalize="words"
                error={formErrors.name}
                editable={!updateLoading}
              />
              <Field
                theme={theme}
                icon={Mail}
                label={t("profile.email")}
                value={email}
                onChangeText={setEmail}
                placeholder={t("profile.emailPlaceholder")}
                keyboardType="email-address"
                autoCapitalize="none"
                error={formErrors.email}
                editable={!updateLoading}
              />
              <Field
                theme={theme}
                icon={Phone}
                label={t("profile.phone")}
                value={phone}
                onChangeText={setPhone}
                placeholder={t("profile.phonePlaceholder")}
                keyboardType="phone-pad"
                error={formErrors.phone}
                editable={!updateLoading}
              />
              <Field
                theme={theme}
                icon={MapPin}
                label={t("profile.city")}
                value={city}
                onChangeText={setCity}
                placeholder={t("profile.cityPlaceholder")}
                error={formErrors.city}
                editable={!updateLoading}
              />

              <GradientButton
                onPress={updateProfile}
                disabled={!canSave}
                loading={updateLoading}
                label={t("common.saveChanges")}
                style={styles.saveButton}
              />

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={closeEditProfile}
                activeOpacity={0.7}
                disabled={updateLoading}
              >
                <Text style={[styles.cancelText, { color: theme.bodyText }]}>
                  {t("common.cancel")}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* LANGUAGE SHEET */}
      <Modal
        visible={languageModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setLanguageModalVisible(false)}
      >
        <View style={[styles.overlay, { backgroundColor: theme.modalOverlay }]}>
          <View style={[styles.sheet, { backgroundColor: theme.surface }]}>
            <SheetHeader
              title={t("profile.selectLanguage")}
              subtitle={t("profile.languageSub")}
              onClose={() => setLanguageModalVisible(false)}
              theme={theme}
            />

            <View>
              {LANGUAGES.map((lang) => {
                const isActive = currentLanguage === lang.code;
                return (
                  <TouchableOpacity
                    key={lang.code}
                    style={[
                      styles.languageRow,
                      {
                        backgroundColor: isActive ? theme.blueSoft : theme.fieldBg,
                        borderColor: isActive ? theme.primary : theme.fieldBorder,
                      },
                    ]}
                    activeOpacity={0.75}
                    onPress={() => changeLanguage(lang.code)}
                  >
                    <Text style={[styles.languageRowText, { color: theme.titleText }]}>
                      {lang.label}
                    </Text>
                    {isActive ? (
                      <View
                        style={[styles.languageCheck, { backgroundColor: theme.primary }]}
                      >
                        <Check size={14} color={WHITE} strokeWidth={3} />
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Styles — fontFamily: font applied to every text style               */
/* ------------------------------------------------------------------ */
const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  fill: { width: "100%", height: "100%" },
  center: { alignItems: "center", justifyContent: "center" },
  rtlFlip: { transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] },
  scrollContent: { flexGrow: 1 },
  padded: { paddingHorizontal: PAGE_PADDING },
  disabled: { opacity: 0.5 },

  gradBtn: {
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  gradBtnText: { color: WHITE, fontSize: 15.5, fontWeight: "800", fontFamily: font },

  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  shape: { position: "absolute" },
  welcome: {
    position: "absolute",
    left: 22,
    right: 22,
  },
  welcomeTitle: {
    color: ON_HERO,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: -0.9,
    fontFamily: font,
  },
  welcomeSub: {
    color: ON_HERO_SOFT,
    fontSize: 15,
    fontWeight: "500",
    marginTop: 4,
    fontFamily: font,
  },

  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    gap: 12,
  },
  topBarBg: {
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    overflow: "hidden",
  },
  barButton: {
    width: TOP_BAR_CONTENT,
    height: TOP_BAR_CONTENT,
    borderRadius: TOP_BAR_CONTENT / 2,
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  barTitle: {
    flex: 1,
    height: TOP_BAR_CONTENT,
    lineHeight: TOP_BAR_CONTENT,
    textAlign: "center",
    color: ON_HERO,
    fontSize: 17,
    fontWeight: "800",
    fontFamily: font,
  },

  avatarWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  avatarRing: {
    width: AVATAR_OUTER,
    height: AVATAR_OUTER,
    borderRadius: AVATAR_OUTER / 2,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 10,
  },
  avatarText: { color: WHITE, fontWeight: "900", fontFamily: font },
  onlineDot: {
    position: "absolute",
    end: 6,
    bottom: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: ONLINE,
    borderWidth: 3,
  },
  avatarCameraButton: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#2563EB",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    elevation: 5,
  },
  avatarUploadOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: AVATAR / 2,
    backgroundColor: "rgba(10,46,158,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },

  sheetBody: { paddingBottom: 40 },
  identity: { alignItems: "center", paddingHorizontal: PAGE_PADDING },
  cardName: { fontSize: 25, fontWeight: "900", letterSpacing: -0.7, fontFamily: font },
  emailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
    maxWidth: "92%",
  },
  cardEmail: { fontSize: 13.5, fontWeight: "500", flexShrink: 1, fontFamily: font },
  cityChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  cityChipText: { fontSize: 12.5, fontWeight: "700", fontFamily: font },

  quickRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 18,
    alignSelf: "stretch",
  },
  quickPrimaryWrap: { flex: 1 },
  quickPrimary: {
    height: 50,
    borderRadius: 25,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  quickPrimaryText: { color: WHITE, fontSize: 14.5, fontWeight: "800", fontFamily: font },
  quickSquare: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  statsCard: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 22,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  stat: { flex: 1, alignItems: "center" },
  statNumber: { fontSize: 25, fontWeight: "900", letterSpacing: -0.6, fontFamily: font },
  statLabel: { fontSize: 12.5, fontWeight: "600", marginTop: 3, fontFamily: font },
  statDivider: { width: 1, height: 36 },

  section: { marginTop: 28 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
    marginBottom: 14,
  },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionBar: { width: 4, height: 20, borderRadius: 2 },
  sectionTitle: { fontSize: 21, fontWeight: "800", letterSpacing: -0.5, fontFamily: font },
  sectionSubtitle: { fontSize: 13, fontWeight: "500", marginTop: 3, fontFamily: font },
  countPill: {
    minWidth: 34,
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  countText: { fontSize: 13, fontWeight: "800", fontFamily: font },

  /* ── Account section (Personal info / Settings) ── */
  accountSection: { marginTop: 22, marginBottom: 6 },

  groupLabel: {
    textAlign: "center",
    fontSize: 13.5,
    fontWeight: "800",
    letterSpacing: 0.1,
    marginTop: 26,
    marginBottom: 6,
    fontFamily: font,
  },
  groupLabelFirst: { marginTop: 4 },

  rowDivider: {
    height: StyleSheet.hairlineWidth,
    marginTop: 10,
    marginBottom: 10,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: ROW_GAP,
    minHeight: 68,
  },
  rowIcon: {
    width: ROW_ICON_COL,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  rowText: { flex: 1, justifyContent: "center" },

  /* Personal-info rows: small label above, larger value below */
  infoLabel: { fontSize: 12.5, fontWeight: "600", fontFamily: font },
  infoValue: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 3,
    fontFamily: font,
  },

  /* Settings rows: title above, small bold subtitle below */
  settingTitle: { fontSize: 16, fontWeight: "700", fontFamily: font },
  settingSubtitle: {
    fontSize: 12.5,
    fontWeight: "800",
    marginTop: 3,
    fontFamily: font,
  },

  tileRow: { paddingHorizontal: PAGE_PADDING, paddingBottom: 4 },
  tile: { borderRadius: 26, overflow: "hidden" },
  tileTopStart: { position: "absolute", top: 10, start: 10 },
  tileTopEnd: { position: "absolute", top: 10, end: 10 },
  tileOverlay: {
    position: "absolute",
    start: 0,
    end: 0,
    bottom: 0,
    paddingHorizontal: 13,
    paddingBottom: 13,
  },
  tileName: { color: WHITE, fontSize: 14, fontWeight: "700", letterSpacing: -0.2, fontFamily: font },
  tilePrice: {
    color: SKY_SOFT,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 2,
    fontFamily: font,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  chipGlass: { backgroundColor: "rgba(11,27,58,0.45)" },
  chipText: { fontSize: 11, fontWeight: "800", fontFamily: font },

  versionText: {
    textAlign: "center",
    marginTop: 28,
    fontSize: 12,
    fontWeight: "600",
    fontFamily: font,
  },

  skeletonRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: PAGE_PADDING,
    overflow: "hidden",
  },
  skelBars: {
    position: "absolute",
    start: 12,
    end: 12,
    bottom: 14,
    gap: 8,
  },
  skelBar: { height: 10, borderRadius: 5 },

  empty: { alignItems: "center", paddingVertical: 26, paddingHorizontal: 24 },
  emptyCard: {
    borderRadius: 24,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", fontFamily: font },
  emptyText: {
    marginTop: 6,
    textAlign: "center",
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "500",
    fontFamily: font,
  },
  emptyCta: { marginTop: 16, alignSelf: "stretch" },

  overlay: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 40,
    maxHeight: "92%",
  },
  sheetHandle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12,
  },
  sheetTitle: { fontSize: 21, fontWeight: "800", letterSpacing: -0.4, fontFamily: font },
  sheetSubtitle: { marginTop: 3, fontSize: 14, fontWeight: "500", fontFamily: font },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },

  qrOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  qrCardWrap: { width: "100%", maxWidth: 360 },
  qrCard: {
    borderRadius: 32,
    overflow: "hidden",
    alignItems: "center",
    paddingBottom: 22,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.3,
    shadowRadius: 28,
    elevation: 16,
  },
  qrBanner: {
    width: "100%",
    height: 112,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 18,
  },
  qrBannerTitle: {
    color: WHITE,
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.2,
    fontFamily: font,
  },
  qrClose: {
    position: "absolute",
    top: 14,
    end: 14,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  qrAvatarWrap: { marginTop: -(AVATAR_OUTER / 2 - 14), alignItems: "center" },
  qrAvatarRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  qrName: {
    marginTop: 10,
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.4,
    maxWidth: "86%",
    fontFamily: font,
  },
  qrFrameOuter: { marginTop: 18, padding: 12 },
  qrFrameInner: {
    padding: 10,
    borderRadius: 16,
    backgroundColor: WHITE,
  },
  qrHint: {
    marginTop: 12,
    paddingHorizontal: 32,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
    fontFamily: font,
  },
  qrActions: { width: "100%", paddingHorizontal: 22, marginTop: 18 },
  qrSecondaryBtn: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },

  field: { marginTop: 14 },
  fieldLabel: { fontSize: 13, fontWeight: "700", marginBottom: 7, fontFamily: font },
  fieldBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 54,
    borderWidth: 1.5,
    borderRadius: 18,
    paddingHorizontal: 16,
  },
  fieldInput: { flex: 1, fontSize: 15, fontWeight: "600", height: "100%", fontFamily: font },
  fieldError: {
    marginTop: 6,
    marginStart: 4,
    color: RED,
    fontSize: 12,
    fontWeight: "600",
    fontFamily: font,
  },

  saveButton: { marginTop: 26 },
  cancelButton: {
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  cancelText: { fontSize: 15, fontWeight: "700", fontFamily: font },

  languageRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 1.5,
    marginTop: 10,
  },
  languageRowText: { fontSize: 16, fontWeight: "700", fontFamily: font },
  languageCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});