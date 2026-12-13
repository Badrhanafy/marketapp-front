import {
  ArrowUpRight,
  Bike,
  BookOpen,
  Camera,
  Car,
  ChevronRight,
  Dumbbell,
  Flame,
  Heart,
  Home,
  Map as MapIcon,
  MapPin,
  Plus,
  Search,
  Shirt,
  Smartphone,
  Sparkles,
  Tag,
  Watch,
  X,
} from "lucide-react-native";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  Easing,
  FlatList,
  I18nManager,
  Image,
  ImageBackground,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Path } from "react-native-svg";

import logo from "../../../assets/applogo.png";
import api from "../../api/client";
import NotificationBell from "../../components/NotificationBell";
import { media_URL } from "../../constants/config";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationContext";
import BannerSlider from "./BannerSlider";

import backgroundimage from "../../../assets/images/imagesell.jpg";
import backgroundimage2 from "../../../assets/images/laayoune.jpg";
import imageSell from "../../../assets/images/merchandiser.jpg";

/* ──────────────────────────────────────────────────────────────
   Global typography — applied to every Text style
   ────────────────────────────────────────────────────────────── */
const FONT = "font2";

/* ──────────────────────────────────────────────────────────────
   Palette
   ────────────────────────────────────────────────────────────── */
const PAGE         = "#FDFDFC";
const CARD         = "#FFFFFF";
const SURFACE      = "#F3F3F1";
const SURFACE_DEEP = "#E3E3DF";
const HAIRLINE     = "#ECECE8";

const LIME         = "#CBF705";
const LIME_SOFT    = "rgba(203,247,5,0.22)";

const CHARCOAL     = "#1C1D1B";
const HEART        = "#D6453D";

const INK          = "#161715";
const INK_SOFT     = "#434540";
const MUTED        = "#868882";
const STRIKE       = "#B7B8B2";
const SKELETON     = "#EDEDE9";
const BACKDROP     = "rgba(22,23,21,0.38)";
const WHITE        = "#FFFFFF";

/* ──────────────────────────────────────────────────────────────
   Layout constants
   ────────────────────────────────────────────────────────────── */
const MEDIUM_BP = 600;
const WIDE_BP = 1000;
const DIALOG_BP = 700;
const MAX_CONTENT_W = 1120;
const RAIL_GAP = 16;
const JA_GAP = 26;
const JA_IMAGE_RATIO = 0.72;
const JA_RADIUS = 24;
const JA_MAX_IMAGES = 6;
const IMG_RADIUS = 18;
const SECTION_GAP = 52;
const STICKY_THRESHOLD = 150;

const HEADER_GRID = {
  brand: 46,
  gap: 10,
  bell: 44,
  account: 42,
};

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

const shadowSoft = {
  shadowColor: INK,
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};
const shadowLift = {
  shadowColor: INK,
  shadowOpacity: 0.06,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};
const tileLift = {
  shadowColor: INK,
  shadowOpacity: 0.12,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

/* ──────────────────────────────────────────────────────────────
   Responsive metrics
   ────────────────────────────────────────────────────────────── */
const useMetrics = () => {
  const { width: winW, height: winH } = useWindowDimensions();
  return useMemo(() => {
    const isMedium = winW >= MEDIUM_BP;
    const isWide = winW >= WIDE_BP;
    const pad = isWide ? 32 : isMedium ? 24 : 20;
    const contentW = Math.min(winW, MAX_CONTENT_W);
    const inner = contentW - pad * 2;
    const railCols = isWide ? 5 : isMedium ? 4 : 0;
    const cardW = railCols
      ? Math.floor((inner - RAIL_GAP * (railCols - 1)) / (railCols - 0.35))
      : clamp(Math.round(winW * 0.43), 140, 190);
    const jaCols = isWide ? 3 : isMedium ? 2 : 1;
    const jaW = Math.floor((inner - JA_GAP * (jaCols - 1)) / jaCols);

    const catGap = isWide ? 16 : isMedium ? 14 : 12;
    const catSize = isWide
      ? 78
      : isMedium
      ? 72
      : clamp(Math.floor((inner - catGap * 4) / 4.2), 58, 74);
    const catRadius = Math.round(catSize * 0.32);
    const catOffset = Math.round(catSize * 0.1);
    const catColW = catSize + catOffset + 6;

    return {
      winW,
      winH,
      isMedium,
      isWide,
      pad,
      contentW,
      inner,
      cardW,
      jaCols,
      jaW,
      catGap,
      catSize,
      catRadius,
      catOffset,
      catColW,
    };
  }, [winW, winH]);
};

/* ──────────────────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────────────────── */
const stripSlash = (s) => (s?.endsWith("/") ? s.slice(0, -1) : s || "");

const getMediaUrl = (mediaItem) => {
  if (!mediaItem?.path) return null;
  const path = mediaItem.path.startsWith("/")
    ? mediaItem.path.slice(1)
    : mediaItem.path;
  return `${stripSlash(media_URL)}/storage/${path}`;
};

const getFirstImage = (product) => {
  const media = product?.media;
  if (!media || media.length === 0) return null;
  const first = media.find((m) => m.type === "image") || media[0];
  return getMediaUrl(first);
};

const getAllImages = (product) => {
  const media = product?.media;
  if (!Array.isArray(media) || media.length === 0) return [];
  const imgs = media.filter((m) => m.type === "image");
  const list = imgs.length > 0 ? imgs : media;
  return list.slice(0, JA_MAX_IMAGES).map(getMediaUrl).filter(Boolean);
};

const getCategoryImage = (cat) => {
  const raw =
    cat?.icon ??
    cat?.icon_url ??
    cat?.image ??
    cat?.image_url ??
    cat?.photo ??
    cat?.thumbnail ??
    null;

  if (typeof raw !== "string" || raw.length === 0) return null;
  if (/^https?:\/\//i.test(raw)) return raw;

  const clean = raw.startsWith("/") ? raw.slice(1) : raw;
  if (clean.startsWith("storage/")) return `${stripSlash(media_URL)}/${clean}`;
  return `${stripSlash(media_URL)}/storage/${clean}`;
};

const getCategoryIcon = (name) => {
  const n = (name || "").toLowerCase();
  if (n.includes("electronic") || n.includes("phone") || n.includes("tech"))
    return Smartphone;
  if (
    n.includes("cloth") ||
    n.includes("fashion") ||
    n.includes("wear") ||
    n.includes("shirt")
  )
    return Shirt;
  if (n.includes("home") || n.includes("furniture") || n.includes("house"))
    return Home;
  if (n.includes("sport") || n.includes("gym") || n.includes("fitness"))
    return Dumbbell;
  if (n.includes("book") || n.includes("edu")) return BookOpen;
  if (n.includes("vehicle") || n.includes("car") || n.includes("auto"))
    return Car;
  if (n.includes("watch") || n.includes("jewel")) return Watch;
  if (n.includes("bike") || n.includes("outdoor") || n.includes("cycle"))
    return Bike;
  if (n.includes("camera") || n.includes("photo")) return Camera;
  return Tag;
};

const getOldPrice = (p) =>
  Number(p?.old_price || p?.compare_price || p?.original_price || 0) || 0;

const getDiscountPct = (p) => {
  if (p?.discount_percent) return Math.round(Number(p.discount_percent));
  const old = getOldPrice(p);
  const cur = Number(p?.price || 0);
  if (old > cur && cur > 0) return Math.round(((old - cur) / old) * 100);
  return 0;
};

const toText = (v) => {
  if (!v) return null;
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "object") return toText(v.name || v.title || v.city);
  return null;
};

const getCity = (p) =>
  toText(p?.city) ||
  toText(p?.city_name) ||
  toText(p?.location?.city) ||
  toText(p?.location) ||
  toText(p?.user?.city) ||
  toText(p?.seller?.city) ||
  null;

const getCategoryName = (p) =>
  toText(p?.category) || toText(p?.category_name) || null;

const formatPrice = (v) => Number(v || 0).toLocaleString();

const productKey = (item) => `p-${item.id}`;
const categoryKey = (item) => `c-${item.id}`;

/* ──────────────────────────────────────────────────────────────
   Liked-state helpers
   ────────────────────────────────────────────────────────────── */
const isLikedOnServer = (product) => {
  const raw =
    product?.is_liked ??
    product?.liked ??
    product?.is_liked_by_user ??
    product?.liked_by_me ??
    product?.user_liked ??
    product?.liked_by_current_user ??
    false;
  return Boolean(raw);
};

const parseLikeNotification = (n) => {
  if (!n) return null;
  const type = String(n.type || "").toLowerCase();
  const data = n.data || {};
  const isLike =
    type === "like" ||
    type === "product_liked" ||
    type === "product.like" ||
    type === "new_like" ||
    type.includes("like");
  if (!isLike) return null;

  const productId =
    n.product_id ??
    data.product_id ??
    data.product?.id ??
    data.likeable_id ??
    null;
  if (!productId) return null;

  const liked =
    data.liked ??
    data.is_liked ??
    (data.action === "unlike" ? false : true);

  return { productId: String(productId), liked: Boolean(liked) };
};

/* ──────────────────────────────────────────────────────────────
   Fast-selling art
   ────────────────────────────────────────────────────────────── */
const FastSellArt = memo(function FastSellArt({ size = 120 }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      style={styles.rtlFlip}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Circle
        cx="72"
        cy="60"
        r="52"
        stroke={LIME}
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeDasharray="2 7"
        strokeLinecap="round"
        fill="none"
      />
      <Path d="M6 46 H30" stroke={LIME} strokeWidth="4" strokeLinecap="round" strokeOpacity="0.9" />
      <Path d="M0 60 H24" stroke={LIME} strokeWidth="4" strokeLinecap="round" strokeOpacity="0.55" />
      <Path d="M10 74 H32" stroke={LIME} strokeWidth="4" strokeLinecap="round" strokeOpacity="0.3" />
      <Circle cx="72" cy="60" r="40" fill={LIME} />
      <Path
        d="M81 25 L55 65 H71 L62 95 L91 52 H75 Z"
        fill={CHARCOAL}
        strokeLinejoin="round"
        stroke={CHARCOAL}
        strokeWidth="2"
      />
      <Circle cx="108" cy="22" r="3.5" fill={LIME} />
      <Circle cx="22" cy="24" r="2.5" fill={LIME} fillOpacity="0.7" />
      <Circle cx="104" cy="104" r="2.5" fill={LIME} fillOpacity="0.7" />
    </Svg>
  );
});

/* ──────────────────────────────────────────────────────────────
   Section title
   ────────────────────────────────────────────────────────────── */
const SectionTitle = memo(function SectionTitle({
  title,
  subtitle,
  actionLabel,
  onAction,
  pad,
  tone = "lime",
}) {
  const railColor = tone === "dark" ? CHARCOAL : LIME;
  return (
    <View style={[styles.sectionHeader, { paddingHorizontal: pad }]}>
      <View style={styles.sectionTexts}>
        <View style={styles.sectionTitleRow}>
          <View style={[styles.sectionRail, { backgroundColor: railColor }]} />
          <Text style={styles.sectionTitle} numberOfLines={1}>
            {title}
          </Text>
        </View>
        {!!subtitle && (
          <Text style={styles.sectionSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {onAction ? (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onAction}
          hitSlop={10}
          style={styles.seeAllBtn}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text style={styles.seeAllText}>{actionLabel}</Text>
          <View style={styles.seeAllIcon}>
            <ChevronRight size={13} color={INK} strokeWidth={2.8} style={styles.rtlFlip} />
          </View>
        </TouchableOpacity>
      ) : null}
    </View>
  );
});

/* ──────────────────────────────────────────────────────────────
   CATEGORY TILE
   ────────────────────────────────────────────────────────────── */
const BACKDROPS = [
  { bg: LIME, rotate: "10deg" },
  { bg: CHARCOAL, rotate: "-9deg" },
  { bg: SURFACE_DEEP, rotate: "8deg" },
];

const CategoryTile = memo(function CategoryTile({
  category,
  index,
  onPress,
  metrics,
}) {
  const [failed, setFailed] = useState(false);
  const uri = getCategoryImage(category);
  const Icon = getCategoryIcon(category?.name);
  const showImage = !!uri && !failed;
  const back = BACKDROPS[index % BACKDROPS.length];

  const { catSize, catRadius, catOffset, catColW } = metrics;
  const box = catSize + catOffset;

  const scale = useRef(new Animated.Value(1)).current;
  const labelOpacity = useRef(new Animated.Value(1)).current;

  const pressIn = useCallback(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 0.95,
        useNativeDriver: true,
        speed: 40,
        bounciness: 0,
      }),
      Animated.timing(labelOpacity, {
        toValue: 0.7,
        duration: 120,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scale, labelOpacity]);

  const pressOut = useCallback(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 24,
        bounciness: 7,
      }),
      Animated.timing(labelOpacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scale, labelOpacity]);

  const handle = useCallback(() => onPress?.(category), [onPress, category]);

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={handle}
      onPressIn={pressIn}
      onPressOut={pressOut}
      style={[styles.tileCol, { width: catColW }]}
      accessibilityRole="button"
      accessibilityLabel={category?.name}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <View style={{ width: box, height: box, alignSelf: "center" }}>
          <View
            style={[
              styles.tileBack,
              {
                width: catSize,
                height: catSize,
                borderRadius: catRadius,
                backgroundColor: back.bg,
                transform: [{ rotate: back.rotate }],
              },
            ]}
          />
          <View
            style={[
              styles.tileImage,
              { width: catSize, height: catSize, borderRadius: catRadius },
            ]}
          >
            {showImage ? (
              <Image
                source={{ uri }}
                style={styles.fill}
                resizeMode="cover"
                fadeDuration={0}
                onError={() => setFailed(true)}
              />
            ) : (
              <View style={[styles.fill, styles.center]}>
                <Icon
                  size={Math.round(catSize * 0.36)}
                  color={INK_SOFT}
                  strokeWidth={1.9}
                />
              </View>
            )}
          </View>
        </View>
      </Animated.View>

      <Animated.Text
        style={[styles.tileLabel, { opacity: labelOpacity }]}
        numberOfLines={2}
      >
        {category?.name}
      </Animated.Text>
    </TouchableOpacity>
  );
});

/* ──────────────────────────────────────────────────────────────
   Category rail
   ────────────────────────────────────────────────────────────── */
const CategoryRail = memo(function CategoryRail({ categories, metrics, pad, onSelect }) {
  const { catColW, catGap, inner } = metrics;
  const count = categories.length;
  const fits = count * catColW + (count - 1) * catGap <= inner;
  const step = catColW + catGap;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.tileScroll, { marginHorizontal: -pad }]}
      contentContainerStyle={{
        paddingHorizontal: pad,
        paddingTop: 6,
        paddingBottom: 4,
        gap: catGap,
        flexGrow: 1,
        justifyContent: fits ? "center" : "flex-start",
        alignItems: "flex-start",
      }}
      snapToInterval={fits ? undefined : step}
      snapToAlignment="start"
      decelerationRate="fast"
    >
      {categories.map((cat, i) => (
        <CategoryTile
          key={categoryKey(cat)}
          category={cat}
          index={i}
          metrics={metrics}
          onPress={onSelect}
        />
      ))}
    </ScrollView>
  );
});

/* ──────────────────────────────────────────────────────────────
   Category chip
   ────────────────────────────────────────────────────────────── */
const CategoryChip = memo(function CategoryChip({ item, onPress, label }) {
  const Icon = getCategoryIcon(item?.name);
  const handle = useCallback(() => onPress(item), [onPress, item]);
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handle}
      style={styles.chip}
      accessibilityRole="button"
      accessibilityLabel={label || item?.name}
    >
      <Icon size={15} color={INK_SOFT} strokeWidth={2} />
      <Text style={styles.chipLabel} numberOfLines={1}>
        {label || item?.name}
      </Text>
    </TouchableOpacity>
  );
});

/* ──────────────────────────────────────────────────────────────
   Heart button
   ────────────────────────────────────────────────────────────── */
const HeartButton = memo(function HeartButton({
  liked,
  onToggle,
  pulseKey,
  size = 40,
  heartSize = 18,
  style,
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const lastPulseKey = useRef(null);

  const handlePress = useCallback(
    (e) => {
      e?.stopPropagation?.();
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.25,
          duration: 120,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 4,
          tension: 80,
          useNativeDriver: true,
        }),
      ]).start();
      onToggle?.();
    },
    [scale, onToggle]
  );

  useEffect(() => {
    if (!pulseKey || pulseKey === lastPulseKey.current) return;
    lastPulseKey.current = pulseKey;
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 1.35,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 4,
        tension: 70,
        useNativeDriver: true,
      }),
    ]).start();
  }, [pulseKey, scale]);

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handlePress}
      hitSlop={8}
      style={[
        styles.heartBtn,
        { width: size, height: size, borderRadius: size / 2 },
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={liked ? "Unlike" : "Like"}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Heart
          size={heartSize}
          color={liked ? HEART : INK}
          fill={liked ? HEART : "transparent"}
          strokeWidth={2}
        />
      </Animated.View>
    </TouchableOpacity>
  );
});

/* ──────────────────────────────────────────────────────────────
   Product card (rail)
   ────────────────────────────────────────────────────────────── */
const ProductCard = memo(function ProductCard({
  item,
  onPress,
  onToggleLike,
  liked,
  pulseKey,
  width,
  currency,
  cityFallback,
}) {
  const [failed, setFailed] = useState(false);
  const image = getFirstImage(item);
  const pct = getDiscountPct(item);
  const oldPrice = getOldPrice(item);
  const city = getCity(item) || cityFallback;
  const category = getCategoryName(item);
  const handle = useCallback(() => onPress(item.id), [onPress, item.id]);

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={handle}
      style={{ width }}
      accessibilityRole="button"
      accessibilityLabel={item.name}
    >
      <View style={[styles.cardImageBox, { width, height: width }]}>
        {image && !failed ? (
          <Image
            source={{ uri: image }}
            style={styles.fill}
            resizeMode="cover"
            resizeMethod="resize"
            fadeDuration={0}
            onError={() => setFailed(true)}
          />
        ) : (
          <View style={[styles.fill, styles.center]}>
            <Camera size={28} color={MUTED} strokeWidth={1.8} />
          </View>
        )}

        {pct > 0 ? (
          <View style={styles.offerBadge}>
            <Text style={styles.offerText}>-{pct}%</Text>
          </View>
        ) : null}

        <HeartButton
          liked={liked}
          pulseKey={pulseKey}
          onToggle={() => onToggleLike?.(item)}
          size={34}
          heartSize={16}
          style={styles.cardHeart}
        />

        <View style={styles.cardGo} pointerEvents="none">
          <ArrowUpRight size={15} color={INK} strokeWidth={2.6} style={styles.rtlFlip} />
        </View>
      </View>

      <View style={styles.cardInfo}>
        {category ? (
          <Text style={styles.cardCategory} numberOfLines={1}>
            {category}
          </Text>
        ) : null}
        <Text style={styles.cardName} numberOfLines={2}>
          {item.name}
        </Text>
        <View style={styles.priceRow}>
          <Text style={styles.priceCurrent} numberOfLines={1}>
            {formatPrice(item.price)} <Text style={styles.priceCurrency}>{currency}</Text>
          </Text>
          {oldPrice > Number(item.price) ? (
            <Text style={styles.priceOld} numberOfLines={1}>
              {formatPrice(oldPrice)}
            </Text>
          ) : null}
        </View>
        <View style={styles.metaRow}>
          <MapPin size={11} color={MUTED} strokeWidth={2} />
          <Text style={styles.metaText} numberOfLines={1}>
            {city}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
});

/* ──────────────────────────────────────────────────────────────
   Just Added card
   ────────────────────────────────────────────────────────────── */
const JustAddedCard = memo(function JustAddedCard({
  item,
  onPress,
  onToggleLike,
  liked,
  pulseKey,
  width,
  currency,
  cityFallback,
  newLabel,
}) {
  const [index, setIndex] = useState(0);

  const images = useMemo(() => getAllImages(item), [item]);
  const pct = getDiscountPct(item);
  const oldPrice = getOldPrice(item);
  const city = getCity(item) || cityFallback;
  const category = getCategoryName(item);
  const imageH = Math.round(width * JA_IMAGE_RATIO);

  const handle = useCallback(() => onPress(item.id), [onPress, item.id]);

  const onMomentumEnd = useCallback(
    (e) => {
      const next = Math.round(e.nativeEvent.contentOffset.x / width);
      setIndex(Math.max(0, Math.min(next, images.length - 1)));
    },
    [width, images.length]
  );

  const renderSlide = useCallback(
    ({ item: uri }) => (
      <TouchableOpacity
        activeOpacity={0.96}
        onPress={handle}
        style={{ width, height: imageH }}
      >
        <Image
          source={{ uri }}
          style={styles.fill}
          resizeMode="cover"
          resizeMethod="resize"
          fadeDuration={0}
        />
      </TouchableOpacity>
    ),
    [handle, width, imageH]
  );

  const meta = category ? `${city} · ${category}` : city;

  return (
    <View style={{ width }}>
      <View style={[styles.jaImageBox, { width, height: imageH }]}>
        {images.length > 0 ? (
          <FlatList
            data={images}
            horizontal
            pagingEnabled
            nestedScrollEnabled
            renderItem={renderSlide}
            keyExtractor={(uri, i) => `${item.id}-img-${i}`}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onMomentumEnd}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            initialNumToRender={1}
            maxToRenderPerBatch={2}
            windowSize={3}
          />
        ) : (
          <TouchableOpacity
            activeOpacity={0.96}
            onPress={handle}
            style={[styles.fill, styles.center]}
          >
            <Camera size={34} color={MUTED} strokeWidth={1.8} />
          </TouchableOpacity>
        )}

        <View style={styles.jaTagRow} pointerEvents="none">
          {category ? (
            <View style={styles.jaPill}>
              <Text style={styles.jaPillText} numberOfLines={1}>
                {category}
              </Text>
            </View>
          ) : null}
          {pct > 0 ? (
            <View style={styles.jaDiscountPill}>
              <Text style={styles.jaDiscountText}>-{pct}%</Text>
            </View>
          ) : null}
        </View>

        <HeartButton
          liked={liked}
          pulseKey={pulseKey}
          onToggle={() => onToggleLike?.(item)}
          size={40}
          heartSize={18}
          style={styles.jaHeart}
        />

        {images.length > 1 ? (
          <View style={styles.jaDots} pointerEvents="none">
            {images.map((_, i) => (
              <View key={`dot-${i}`} style={[styles.jaDot, i === index && styles.jaDotActive]} />
            ))}
          </View>
        ) : null}
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={handle}
        style={styles.jaInfo}
        accessibilityRole="button"
        accessibilityLabel={item.name}
      >
        <View style={styles.jaPriceRow}>
          <View style={styles.jaPriceLeft}>
            <Text style={styles.jaPrice} numberOfLines={1}>
              {formatPrice(item.price)}
            </Text>
            <Text style={styles.jaCurrency}>{currency}</Text>
            {oldPrice > Number(item.price) ? (
              <Text style={styles.jaOldPrice} numberOfLines={1}>
                {formatPrice(oldPrice)}
              </Text>
            ) : null}
          </View>
          <View style={styles.jaNewChip}>
            <Sparkles size={12} color={INK} strokeWidth={2.4} />
            <Text style={styles.jaNewChipText}>{newLabel}</Text>
          </View>
        </View>

        <Text style={styles.jaName} numberOfLines={1}>
          {item.name}
        </Text>

        <View style={styles.jaMetaRow}>
          <MapPin size={12} color={MUTED} strokeWidth={2} />
          <Text style={styles.jaMetaText} numberOfLines={1}>
            {meta}
          </Text>
        </View>
      </TouchableOpacity>
    </View>
  );
});

/* ──────────────────────────────────────────────────────────────
   Featured deal
   ────────────────────────────────────────────────────────────── */
const FeaturedDeal = memo(function FeaturedDeal({
  item,
  onPress,
  width,
  offLabel,
  currency,
  ctaLabel,
}) {
  const [failed, setFailed] = useState(false);
  const image = getFirstImage(item);
  const pct = getDiscountPct(item);
  const oldPrice = getOldPrice(item);
  const handle = useCallback(() => onPress(item.id), [onPress, item.id]);

  const sideBySide = width >= 560;
  const imgW = sideBySide ? Math.round(width * 0.52) : width;
  const imgH = sideBySide ? Math.round(imgW * 0.72) : Math.round(width * 0.58);

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={handle}
      style={[styles.featured, { width, flexDirection: sideBySide ? "row" : "column" }]}
      accessibilityRole="button"
      accessibilityLabel={item.name}
    >
      <View style={{ width: imgW, height: imgH, backgroundColor: SURFACE_DEEP }}>
        {image && !failed ? (
          <Image
            source={{ uri: image }}
            style={styles.fill}
            resizeMode="cover"
            resizeMethod="resize"
            fadeDuration={0}
            onError={() => setFailed(true)}
          />
        ) : (
          <View style={[styles.fill, styles.center]}>
            <Camera size={38} color={MUTED} strokeWidth={1.8} />
          </View>
        )}
        {pct > 0 ? (
          <View style={styles.featuredBadge}>
            <Flame size={13} color={INK} strokeWidth={2.4} />
            <Text style={styles.featuredBadgeText}>
              {pct}% {offLabel}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.featuredBody}>
        <Text style={styles.featuredName} numberOfLines={sideBySide ? 3 : 1}>
          {item.name}
        </Text>
        <View style={styles.featuredPriceRow}>
          <Text style={styles.featuredPrice}>
            {formatPrice(item.price)} <Text style={styles.featuredCurrency}>{currency}</Text>
          </Text>
          {oldPrice > Number(item.price) ? (
            <Text style={styles.featuredOld}>{formatPrice(oldPrice)}</Text>
          ) : null}
        </View>
        <View style={styles.featuredCta}>
          <Text style={styles.featuredCtaText}>{ctaLabel}</Text>
          <ChevronRight size={14} color={INK} strokeWidth={2.8} style={styles.rtlFlip} />
        </View>
      </View>
    </TouchableOpacity>
  );
});

/* ──────────────────────────────────────────────────────────────
   Sell block — modern, image-backed with gradient overlay
   ────────────────────────────────────────────────────────────── */
const SellBlock = memo(function SellBlock({
  title,
  subtitle,
  cta,
  onPress,
  eyebrow,
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const [pressed, setPressed] = useState(false);

  const pressIn = useCallback(() => {
    setPressed(true);
    Animated.spring(scale, {
      toValue: 0.985,
      useNativeDriver: true,
      speed: 40,
      bounciness: 0,
    }).start();
  }, [scale]);

  const pressOut = useCallback(() => {
    setPressed(false);
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 24,
      bounciness: 6,
    }).start();
  }, [scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        activeOpacity={1}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        style={styles.sellCard}
        accessibilityRole="button"
        accessibilityLabel={cta}
      >
        <ImageBackground
          source={imageSell}
          style={styles.sellBg}
          resizeMode="cover"
        >
          {/* Dark overlay for legibility */}
          <LinearGradient
            colors={[
              "rgba(12,13,11,0.35)",
              "rgba(12,13,11,0.65)",
              "rgba(12,13,11,0.88)",
            ]}
            locations={[0, 0.55, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          {/* Subtle lime glow on the top-right corner */}
          <LinearGradient
            colors={["rgba(203,247,5,0.22)", "rgba(203,247,5,0)"]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0.2, y: 1 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          <View style={[styles.sellInner, pressed && styles.sellInnerPressed]}>
            {/* Eyebrow — no icon, just a clean label + lime dot */}
            <View style={styles.sellEyebrow}>
              <View style={styles.sellEyebrowDot} />
              <Text style={styles.sellEyebrowText}>
                {eyebrow || "SELL FASTER"}
              </Text>
            </View>

            <Text style={styles.sellTitle} numberOfLines={3}>
              {title}
            </Text>

            {!!subtitle && (
              <Text style={styles.sellSubtitle} numberOfLines={2}>
                {subtitle}
              </Text>
            )}

            <View style={styles.sellCtaRow}>
              <View style={styles.sellCtaBtn}>
                <Plus size={16} color={CHARCOAL} strokeWidth={3} />
                <Text style={styles.sellCtaText}>{cta}</Text>
              </View>
              <View style={styles.sellCtaArrow}>
                <ChevronRight
                  size={16}
                  color={CHARCOAL}
                  strokeWidth={3}
                  style={styles.rtlFlip}
                />
              </View>
            </View>
          </View>
        </ImageBackground>
      </TouchableOpacity>
    </Animated.View>
  );
});

/* ──────────────────────────────────────────────────────────────
   Skeletons
   ────────────────────────────────────────────────────────────── */
const RailSkeleton = memo(function RailSkeleton({ cardW, pad }) {
  return (
    <View style={[styles.skeletonRow, { paddingHorizontal: pad }]}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: cardW }}>
          <View style={[styles.skeletonImage, { width: cardW, height: cardW }]} />
          <View style={styles.skeletonLine} />
          <View style={[styles.skeletonLine, styles.skeletonLineShort]} />
        </View>
      ))}
    </View>
  );
});

const JustAddedSkeleton = memo(function JustAddedSkeleton({ width, pad }) {
  const h = Math.round(width * JA_IMAGE_RATIO);
  return (
    <View style={{ paddingHorizontal: pad }}>
      {[0, 1].map((i) => (
        <View key={i} style={{ marginBottom: JA_GAP }}>
          <View style={[styles.skeletonImage, { width, height: h, borderRadius: JA_RADIUS }]} />
          <View style={[styles.skeletonLine, { width: "40%", height: 16 }]} />
          <View style={[styles.skeletonLine, { width: "85%" }]} />
        </View>
      ))}
    </View>
  );
});

const CategoryRailSkeleton = memo(function CategoryRailSkeleton({ metrics, pad }) {
  return (
    <View style={[styles.tileSkelRow, { paddingHorizontal: pad, gap: metrics.catGap }]}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={[styles.tileCol, { width: metrics.catColW }]}>
          <View
            style={{
              width: metrics.catSize,
              height: metrics.catSize,
              borderRadius: metrics.catRadius,
              backgroundColor: SKELETON,
            }}
          />
          <View style={styles.tileLabelSkeleton} />
        </View>
      ))}
    </View>
  );
});

const RailSeparator = () => <View style={styles.railSeparator} />;

/* ──────────────────────────────────────────────────────────────
   Product rail
   ────────────────────────────────────────────────────────────── */
const ProductRail = memo(function ProductRail({
  title,
  subtitle,
  data,
  loading,
  onSeeAll,
  onOpen,
  onToggleLike,
  likedMap,
  t,
  cardW,
  pad,
  header,
  onLayout,
  tone,
}) {
  const currency = t("common.currency");
  const cityFallback = t("home.cityUnknown", { defaultValue: "City not set" });
  const step = cardW + RAIL_GAP;

  const renderItem = useCallback(
    ({ item }) => {
      const id = String(item.id);
      const entry = likedMap?.get(id);
      return (
        <ProductCard
          item={item}
          onPress={onOpen}
          onToggleLike={onToggleLike}
          liked={entry ? entry.liked : isLikedOnServer(item)}
          pulseKey={entry?.pulseKey}
          width={cardW}
          currency={currency}
          cityFallback={cityFallback}
        />
      );
    },
    [onOpen, onToggleLike, likedMap, cardW, currency, cityFallback]
  );

  if (!loading && data.length === 0 && !header) return null;

  return (
    <View style={styles.section} onLayout={onLayout}>
      <SectionTitle
        title={title}
        subtitle={subtitle}
        pad={pad}
        tone={tone}
        actionLabel={t("home.seeAll", { defaultValue: "See all" })}
        onAction={onSeeAll}
      />
      {header}
      {loading && data.length === 0 ? (
        <RailSkeleton cardW={cardW} pad={pad} />
      ) : data.length > 0 ? (
        <FlatList
          data={data}
          horizontal
          renderItem={renderItem}
          keyExtractor={productKey}
          ItemSeparatorComponent={RailSeparator}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: 4 }}
          snapToInterval={step}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          updateCellsBatchingPeriod={50}
          windowSize={5}
          removeClippedSubviews={Platform.OS === "android"}
        />
      ) : null}
    </View>
  );
});

/* ──────────────────────────────────────────────────────────────
   Search result row
   ────────────────────────────────────────────────────────────── */
const SearchResultRow = memo(function SearchResultRow({
  item,
  onPress,
  currency,
  cityFallback,
}) {
  const [failed, setFailed] = useState(false);
  const image = getFirstImage(item);
  const city = getCity(item) || cityFallback;
  const category = getCategoryName(item);
  const handle = useCallback(() => onPress(item), [onPress, item]);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handle}
      style={styles.resultRow}
      accessibilityRole="button"
      accessibilityLabel={item.name}
    >
      <View style={styles.resultThumb}>
        {image && !failed ? (
          <Image
            source={{ uri: image }}
            style={styles.fill}
            resizeMode="cover"
            resizeMethod="resize"
            fadeDuration={0}
            onError={() => setFailed(true)}
          />
        ) : (
          <View style={[styles.fill, styles.center]}>
            <Camera size={20} color={MUTED} strokeWidth={1.8} />
          </View>
        )}
      </View>
      <View style={styles.resultInfo}>
        <Text style={styles.resultName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.resultPrice} numberOfLines={1}>
          {formatPrice(item.price)} <Text style={styles.priceCurrency}>{currency}</Text>
        </Text>
        <View style={styles.metaRow}>
          <MapPin size={11} color={MUTED} strokeWidth={2} />
          <Text style={styles.metaText} numberOfLines={1}>
            {city}
            {category ? ` · ${category}` : ""}
          </Text>
        </View>
      </View>
      <ChevronRight size={18} color={STRIKE} strokeWidth={2} style={styles.rtlFlip} />
    </TouchableOpacity>
  );
});

/* ──────────────────────────────────────────────────────────────
   Search modal
   ────────────────────────────────────────────────────────────── */
const SearchModal = memo(function SearchModal({
  visible,
  onClose,
  onClosed,
  query,
  onChangeQuery,
  results,
  suggested,
  categories,
  onOpenProduct,
  onOpenCategory,
  insets,
  t,
}) {
  const { width, height } = useWindowDimensions();
  const isDialog = width >= DIALOG_BP;

  const progress = useRef(new Animated.Value(0)).current;
  const inputRef = useRef(null);
  const [mounted, setMounted] = useState(visible);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) inputRef.current?.focus();
      });
    } else {
      Animated.timing(progress, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setMounted(false);
          onClosed?.();
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const hasQuery = query.trim().length > 0;
  const data = hasQuery ? results : suggested;
  const currency = t("common.currency");
  const cityFallback = t("home.cityUnknown", { defaultValue: "City not set" });

  const renderItem = useCallback(
    ({ item }) => (
      <SearchResultRow
        item={item}
        onPress={onOpenProduct}
        currency={currency}
        cityFallback={cityFallback}
      />
    ),
    [onOpenProduct, currency, cityFallback]
  );

  const header = (
    <View>
      {!hasQuery && categories.length > 0 ? (
        <>
          <Text style={styles.panelLabel}>
            {t("home.browseCategories", { defaultValue: "Browse categories" })}
          </Text>
          <View style={styles.chipWrap}>
            {categories.map((c) => (
              <CategoryChip key={`mc-${c.id}`} item={c} onPress={onOpenCategory} />
            ))}
          </View>
        </>
      ) : null}
      {hasQuery ? (
        <Text style={styles.panelLabel}>
          {t("home.resultsCount", {
            count: results.length,
            defaultValue: `${results.length} results`,
          })}
        </Text>
      ) : suggested.length > 0 ? (
        <Text style={styles.panelLabel}>
          {t("home.popularNow", { defaultValue: "Popular right now" })}
        </Text>
      ) : null}
    </View>
  );

  if (!mounted) return null;

  const dialogW = Math.min(width - 48, 680);
  const dialogH = Math.min(height - insets.top - insets.bottom - 48, 720);

  const sheetTranslate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [isDialog ? 24 : height * 0.1, 0],
  });
  const sheetScale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [isDialog ? 0.97 : 1, 1],
  });

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
      supportedOrientations={[
        "portrait",
        "portrait-upside-down",
        "landscape",
        "landscape-left",
        "landscape-right",
      ]}
    >
      <View style={styles.modalRoot}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close search" />
        </Animated.View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={[styles.modalKav, isDialog && styles.modalKavDialog]}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              styles.sheet,
              isDialog
                ? { width: dialogW, height: dialogH, borderRadius: 28 }
                : {
                    flex: 1,
                    paddingTop: insets.top,
                    paddingLeft: insets.left,
                    paddingRight: insets.right,
                  },
              {
                opacity: progress,
                transform: [{ translateY: sheetTranslate }, { scale: sheetScale }],
              },
            ]}
          >
            <View style={[styles.panelBar, isDialog && styles.panelBarDialog]}>
              <View style={[styles.panelInput, focused && styles.panelInputFocused]}>
                <Search size={20} color={INK_SOFT} strokeWidth={2} />
                <TextInput
                  ref={inputRef}
                  value={query}
                  onChangeText={onChangeQuery}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  placeholder={t("home.searchPlaceholder")}
                  placeholderTextColor={MUTED}
                  style={styles.panelTextInput}
                  returnKeyType="search"
                  autoCorrect={false}
                  autoCapitalize="none"
                  selectionColor={INK}
                />
                {query.length > 0 ? (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    hitSlop={8}
                    onPress={() => onChangeQuery("")}
                    style={styles.panelClear}
                    accessibilityRole="button"
                    accessibilityLabel="Clear"
                  >
                    <X size={13} color={WHITE} strokeWidth={3} />
                  </TouchableOpacity>
                ) : null}
              </View>
              <TouchableOpacity activeOpacity={0.8} hitSlop={8} onPress={onClose} accessibilityRole="button">
                <Text style={styles.panelCancel}>{t("common.cancel", { defaultValue: "Cancel" })}</Text>
              </TouchableOpacity>
            </View>

            <FlatList
              style={styles.flex1}
              data={data}
              renderItem={renderItem}
              keyExtractor={productKey}
              ListHeaderComponent={header}
              ListEmptyComponent={
                hasQuery ? (
                  <Text style={styles.panelEmpty}>
                    {t("home.noResults", { defaultValue: "No results for this search" })}
                  </Text>
                ) : null
              }
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: isDialog ? 24 : 16,
                paddingBottom: (isDialog ? 0 : insets.bottom) + 28,
              }}
              initialNumToRender={8}
              windowSize={7}
            />
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
});

/* ──────────────────────────────────────────────────────────────
   Avatar
   ────────────────────────────────────────────────────────────── */
const Avatar = memo(function Avatar({ uri, initial, size = 34 }) {
  const radius = size / 2;
  return (
    <View
      style={[
        styles.avatarRing,
        { width: size + 8, height: size + 8, borderRadius: (size + 8) / 2 },
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: radius }}
          resizeMode="cover"
          resizeMethod="resize"
        />
      ) : (
        <View
          style={[
            styles.avatarFallback,
            { width: size, height: size, borderRadius: radius },
          ]}
        >
          <Text style={[styles.avatarInitial, { fontSize: Math.round(size * 0.42) }]}>
            {initial}
          </Text>
        </View>
      )}
    </View>
  );
});

/* ──────────────────────────────────────────────────────────────
   Header search bar
   ────────────────────────────────────────────────────────────── */
const HeaderSearch = memo(function HeaderSearch({ onPress, label }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.headerSearchPill}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Search"
    >
      <Search size={20} color={INK_SOFT} strokeWidth={2} />
      <Text style={styles.headerSearchText} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
});

/* ──────────────────────────────────────────────────────────────
   Bell + Account cluster
   ────────────────────────────────────────────────────────────── */
const BellCluster = memo(function BellCluster({
  unreadCount,
  onBellPress,
  avatarUrl,
  initial,
  onAccountPress,
}) {
  return (
    <View style={styles.bellCluster}>
      <View style={styles.bellSlot}>
        <NotificationBell
          unreadCount={unreadCount || 0}
          iconColor={INK}
          onPress={onBellPress}
        />
      </View>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onAccountPress}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Account"
        style={styles.accountSlot}
      >
        <Avatar uri={avatarUrl} initial={initial} size={34} />
      </TouchableOpacity>
    </View>
  );
});

/* ──────────────────────────────────────────────────────────────
   Header
   ────────────────────────────────────────────────────────────── */
const Header = memo(function Header({
  insets,
  avatarUrl,
  initial,
  t,
  unreadCount,
  onBellPress,
  categories,
  catLoading,
  pad,
  metrics,
  onOpenSearch,
  onOpenSettings,
  onOpenNearby,
  onSelectCategory,
}) {
  return (
    <View
      style={[
        styles.header,
        {
          paddingTop: insets.top + 12,
          paddingLeft: Math.max(pad, insets.left),
          paddingRight: Math.max(pad, insets.right),
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.brandSlot}>
          <Image
            source={logo}
            style={styles.brandLogo}
            resizeMode="contain"
            accessibilityRole="image"
            accessibilityLabel="App logo"
          />
        </View>

        <View style={styles.topMeta}>
          <Text style={styles.greetingSmall} numberOfLines={1}>
            {t("home.welcomeBack")}
          </Text>
          <Text style={styles.userName} numberOfLines={1}>
            Souma
          </Text>
        </View>

        <BellCluster
          unreadCount={unreadCount}
          onBellPress={onBellPress}
          avatarUrl={avatarUrl}
          initial={initial}
          onAccountPress={onOpenSettings}
        />
      </View>

      <View style={styles.searchRow}>
        <HeaderSearch onPress={onOpenSearch} label={t("home.searchPlaceholder")} />
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onOpenNearby}
          style={styles.filterBtn}
          accessibilityRole="button"
          accessibilityLabel={t("home.nearby", { defaultValue: "Nearby" })}
        >
          <MapIcon size={20} color={INK} strokeWidth={2.1} />
        </TouchableOpacity>
      </View>

      {categories.length > 0 ? (
        <CategoryRail
          categories={categories}
          metrics={metrics}
          pad={pad}
          onSelect={onSelectCategory}
        />
      ) : catLoading ? (
        <CategoryRailSkeleton metrics={metrics} pad={pad} />
      ) : null}
    </View>
  );
});

/* ──────────────────────────────────────────────────────────────
   Sticky bar
   ────────────────────────────────────────────────────────────── */
const StickyBar = memo(function StickyBar({
  insets,
  pad,
  opacity,
  translateY,
  active,
  onOpenSearch,
  logoSource,
  unreadCount,
  onBellPress,
  searchLabel,
}) {
  return (
    <Animated.View
      style={[
        styles.stickyBar,
        {
          paddingTop: insets.top + 8,
          paddingLeft: Math.max(pad, insets.left),
          paddingRight: Math.max(pad, insets.right),
          opacity,
          transform: [{ translateY }],
        },
      ]}
      pointerEvents={active ? "auto" : "none"}
    >
      <View style={styles.stickyInner}>
        <Image
          source={logoSource}
          style={styles.stickyLogo}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="App logo"
        />
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onOpenSearch}
          style={styles.stickySearch}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Search size={16} color={INK_SOFT} strokeWidth={2.2} />
          <Text style={styles.stickySearchText} numberOfLines={1}>
            {searchLabel}
          </Text>
        </TouchableOpacity>

        <View style={styles.stickyBell}>
          <NotificationBell
            unreadCount={unreadCount || 0}
            iconColor={INK}
            onPress={onBellPress}
          />
        </View>
      </View>
    </Animated.View>
  );
});

/* ==================================================================
   Main screen
   ================================================================== */
export default function HomeScreen({ navigation }) {
  const { t } = useTranslation();
  const { user, token } = useAuth();
  const { unreadCount, latestNotification, refresh: refreshNotifications } =
    useNotifications() || {};
  const insets = useSafeAreaInsets();
  const m = useMetrics();

  const slides = useMemo(
    () => [
      {
        key: "discover",
        image: backgroundimage2,
        eyebrow: t("home.discover"),
        title: t("home.discoverTitle"),
        cta: t("home.exploreNow"),
        route: "Explore",
      },
      {
        key: "sell",
        image: imageSell,
        eyebrow: t("home.sellFaster"),
        title: t("home.sellTitle"),
        cta: t("home.postAd"),
        route: "PostAd",
      },
      {
        key: "shop",
        image: backgroundimage,
        eyebrow: t("home.shopLocal"),
        title: t("home.shopTitle"),
        cta: t("home.browseDeals"),
        route: "Explore",
      },
    ],
    [t]
  );

  const sliderRef = useRef(null);
  const scrollRef = useRef(null);
  const sectionY = useRef({});
  const stickyOnRef = useRef(false);
  const scrollY = useRef(new Animated.Value(0)).current;
  const [stickyOn, setStickyOn] = useState(false);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catLoading, setCatLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const [likedMap, setLikedMap] = useState(() => new Map());
  const pendingLikeRef = useRef(new Set());

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/products");
      const list = res.data.products?.data || res.data.data || [];
      setProducts(list);

      setLikedMap((prev) => {
        const next = new Map(prev);
        list.forEach((p) => {
          const id = String(p.id);
          const existing = next.get(id);
          next.set(id, {
            liked: isLikedOnServer(p),
            pulseKey: existing?.pulseKey ?? null,
          });
        });
        return next;
      });
    } catch (err) {
      console.log("HOME PRODUCTS ERROR:", err.response?.data || err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      setCatLoading(true);
      const res = await api.get("/categories");
      setCategories(res.data.categories || res.data.data || []);
    } catch (err) {
      console.log("CATEGORIES ERROR:", err.response?.data || err.message);
    } finally {
      setCatLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [fetchProducts, fetchCategories]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchProducts();
    fetchCategories();
    refreshNotifications?.();
  }, [fetchProducts, fetchCategories, refreshNotifications]);

  const bestSellers = useMemo(
    () =>
      [...products]
        .sort((a, b) => (b.views_count || 0) - (a.views_count || 0))
        .slice(0, 10),
    [products]
  );

  const deals = useMemo(
    () =>
      products
        .map((p) => ({ p, pct: getDiscountPct(p) }))
        .filter((x) => x.pct > 0)
        .sort((a, b) => b.pct - a.pct)
        .slice(0, 10)
        .map((x) => x.p),
    [products]
  );

  const newest = useMemo(
    () =>
      [...products]
        .sort(
          (a, b) =>
            new Date(b.created_at || 0) - new Date(a.created_at || 0) ||
            (b.id || 0) - (a.id || 0)
        )
        .slice(0, 6),
    [products]
  );

  const openProduct = useCallback(
    (id) => navigation.navigate("ProductDetails", { productId: id }),
    [navigation]
  );
  const goExplore = useCallback(() => navigation.navigate("products"), [navigation]);
  const goNearby = useCallback(() => navigation.navigate("Nearby"), [navigation]);
  const goPostAd = useCallback(() => navigation.navigate("PostAd"), [navigation]);
  const goNotifications = useCallback(
    () => navigation.getParent()?.navigate("Notifications"),
    [navigation]
  );
  const goSettings = useCallback(() => navigation.navigate("Settings"), [navigation]);
  const onSelectCategory = useCallback(
    (item) => item && navigation.navigate("CategoryProducts", { categoryName: item.name }),
    [navigation]
  );

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => {
    Keyboard.dismiss();
    setSearchOpen(false);
  }, []);
  const resetQuery = useCallback(() => setQuery(""), []);

  const handleOpenFromSearch = useCallback(
    (product) => {
      closeSearch();
      openProduct(product.id);
    },
    [closeSearch, openProduct]
  );
  const handleOpenCategory = useCallback(
    (cat) => {
      closeSearch();
      onSelectCategory(cat);
    },
    [closeSearch, onSelectCategory]
  );

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) =>
        [p?.name, getCategoryName(p), getCity(p)]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      )
      .slice(0, 40);
  }, [products, query]);

  const markSection = useCallback(
    (key) => (e) => {
      sectionY.current[key] = e.nativeEvent.layout.y;
    },
    []
  );

  const stickyHidden = insets.top + 90;
  const stickyTranslate = scrollY.interpolate({
    inputRange: [STICKY_THRESHOLD, STICKY_THRESHOLD + 40],
    outputRange: [-stickyHidden, 0],
    extrapolate: "clamp",
  });
  const stickyOpacity = scrollY.interpolate({
    inputRange: [STICKY_THRESHOLD, STICKY_THRESHOLD + 40],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
        listener: (e) => {
          const on = e.nativeEvent.contentOffset.y > STICKY_THRESHOLD + 20;
          if (on !== stickyOnRef.current) {
            stickyOnRef.current = on;
            setStickyOn(on);
          }
        },
      }),
    [scrollY]
  );

  const pauseSlider = useCallback(() => sliderRef.current?.pause(), []);
  const resumeSlider = useCallback(() => sliderRef.current?.resume(), []);

  const handleToggleLike = useCallback(
    async (product) => {
      if (!user?.id || !token) return;
      const id = String(product.id);
      if (pendingLikeRef.current.has(id)) return;

      const prev = likedMap.get(id) || {
        liked: isLikedOnServer(product),
        pulseKey: null,
      };
      const nextLiked = !prev.liked;

      pendingLikeRef.current.add(id);
      setLikedMap((prevMap) => {
        const next = new Map(prevMap);
        next.set(id, { ...prev, liked: nextLiked });
        return next;
      });

      try {
        await api.post(`/products/${id}/like`, { liked: nextLiked });
      } catch (err) {
        setLikedMap((prevMap) => {
          const next = new Map(prevMap);
          next.set(id, prev);
          return next;
        });
        console.log(
          "LIKE TOGGLE ERROR:",
          err?.response?.data || err?.message || err
        );
      } finally {
        pendingLikeRef.current.delete(id);
      }
    },
    [likedMap, token, user?.id]
  );

  useEffect(() => {
    if (!latestNotification) return;
    const parsed = parseLikeNotification(latestNotification);
    if (!parsed) return;
    const { productId, liked } = parsed;
    if (pendingLikeRef.current.has(productId)) return;

    setLikedMap((prev) => {
      const next = new Map(prev);
      const current = next.get(productId) || { liked: false, pulseKey: null };
      next.set(productId, {
        liked: liked || current.liked,
        pulseKey: liked ? `rt-${Date.now()}` : current.pulseKey,
      });
      return next;
    });
  }, [latestNotification]);

  const avatarUrl = user?.avatar_url || user?.avatar || user?.photo || null;
  const initial = (user?.name || "?").trim().charAt(0).toUpperCase();
  const userCity = toText(user?.city);

  const nearLabel = userCity
    ? t("home.nearCity", { city: userCity, defaultValue: "Near {{city}}" })
    : t("home.bestSellersSub", { defaultValue: "Most viewed by buyers" });

  const offLabel = t("home.off", { defaultValue: "OFF" });
  const currency = t("common.currency");
  const viewLabel = t("home.view", { defaultValue: "View" });
  const cityFallback = t("home.cityUnknown", { defaultValue: "City not set" });
  const newLabel = t("home.new", { defaultValue: "New" });
  const seeAllLabel = t("home.seeAll", { defaultValue: "See all" });
  const browseAllLabel = t("home.browseAll", { defaultValue: "Browse all listings" });
  const sellEyebrow = t("home.sellEyebrow", { defaultValue: "SELL FASTER" });
  const sellSubtitle = t(
    "home.sellSubtitle",
    { defaultValue: "Reach more buyers in your city. List in under 60 seconds." }
  );

  const featuredDeal = deals[0];
  const restDeals = deals.slice(1);
  const showJustAdded = (loading && newest.length === 0) || newest.length > 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      <Animated.ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollBeginDrag={pauseSlider}
        onMomentumScrollEnd={resumeSlider}
        onScrollEndDrag={resumeSlider}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={INK}
            colors={[INK]}
            progressBackgroundColor={LIME}
            progressViewOffset={insets.top + 8}
          />
        }
        contentContainerStyle={{
          paddingBottom: insets.bottom + 40,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <View style={styles.contentColumn}>
          <Header
            insets={insets}
            avatarUrl={avatarUrl}
            initial={initial}
            t={t}
            unreadCount={unreadCount}
            onBellPress={goNotifications}
            categories={categories}
            catLoading={catLoading}
            pad={m.pad}
            metrics={m}
            onOpenSearch={openSearch}
            onOpenSettings={goSettings}
            onOpenNearby={goNearby}
            onSelectCategory={onSelectCategory}
          />

          <View style={styles.bannerWrap}>
            <BannerSlider ref={sliderRef} slides={slides} />
          </View>

          <ProductRail
            title={t("home.bestSellers", { defaultValue: "Best sellers" })}
            subtitle={nearLabel}
            data={bestSellers}
            loading={loading}
            onSeeAll={goExplore}
            onOpen={openProduct}
            onToggleLike={handleToggleLike}
            likedMap={likedMap}
            t={t}
            cardW={m.cardW}
            pad={m.pad}
            onLayout={markSection("best")}
            tone="lime"
          />

          <ProductRail
            title={t("home.hotDeals", { defaultValue: "Hot deals" })}
            subtitle={t("home.hotDealsSub", { defaultValue: "Biggest discounts right now" })}
            data={restDeals}
            loading={false}
            onSeeAll={goExplore}
            onOpen={openProduct}
            onToggleLike={handleToggleLike}
            likedMap={likedMap}
            t={t}
            cardW={m.cardW}
            pad={m.pad}
            onLayout={markSection("deals")}
            tone="dark"
            header={
              featuredDeal ? (
                <View style={[styles.featuredWrap, { paddingHorizontal: m.pad }]}>
                  <FeaturedDeal
                    item={featuredDeal}
                    onPress={openProduct}
                    width={m.inner}
                    offLabel={offLabel}
                    currency={currency}
                    ctaLabel={viewLabel}
                  />
                </View>
              ) : null
            }
          />

          <View style={[styles.sellWrap, { paddingHorizontal: m.pad }]}>
            <SellBlock
              title={t("home.sellTitle")}
              subtitle={sellSubtitle}
              eyebrow={sellEyebrow}
              cta={t("home.postAd")}
              onPress={goPostAd}
            />
          </View>

          {showJustAdded ? (
            <View style={styles.section} onLayout={markSection("new")}>
              <SectionTitle
                title={t("home.justAdded", { defaultValue: "Just added" })}
                subtitle={t("home.justAddedSub", { defaultValue: "Fresh listings from sellers" })}
                pad={m.pad}
                tone="lime"
                actionLabel={seeAllLabel}
                onAction={goExplore}
              />

              {loading && newest.length === 0 ? (
                <JustAddedSkeleton width={m.jaW} pad={m.pad} />
              ) : (
                <View style={[styles.jaList, { paddingHorizontal: m.pad }]}>
                  {newest.map((item) => {
                    const id = String(item.id);
                    const entry = likedMap.get(id);
                    return (
                      <JustAddedCard
                        key={productKey(item)}
                        item={item}
                        onPress={openProduct}
                        onToggleLike={handleToggleLike}
                        liked={entry ? entry.liked : isLikedOnServer(item)}
                        pulseKey={entry?.pulseKey}
                        width={m.jaW}
                        currency={currency}
                        cityFallback={cityFallback}
                        newLabel={newLabel}
                      />
                    );
                  })}

                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={goExplore}
                    style={styles.jaMoreBtn}
                    accessibilityRole="button"
                    accessibilityLabel={browseAllLabel}
                  >
                    <Text style={styles.jaMoreText}>{browseAllLabel}</Text>
                    <ChevronRight size={18} color={LIME} strokeWidth={2.8} style={styles.rtlFlip} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ) : null}

          {!loading && products.length === 0 ? (
            <Text style={styles.emptyText}>{t("home.noProductsYet")}</Text>
          ) : null}
        </View>
      </Animated.ScrollView>

      <StickyBar
        insets={insets}
        pad={m.pad}
        opacity={stickyOpacity}
        translateY={stickyTranslate}
        active={stickyOn}
        onOpenSearch={openSearch}
        logoSource={logo}
        unreadCount={unreadCount}
        onBellPress={goNotifications}
        searchLabel={t("home.searchPlaceholder")}
      />

      <SearchModal
        visible={searchOpen}
        onClose={closeSearch}
        onClosed={resetQuery}
        query={query}
        onChangeQuery={setQuery}
        results={searchResults}
        suggested={bestSellers.slice(0, 8)}
        categories={categories}
        onOpenProduct={handleOpenFromSearch}
        onOpenCategory={handleOpenCategory}
        insets={insets}
        t={t}
      />
    </View>
  );
}

/* ==================================================================
   Styles
   ================================================================== */
const SEARCH_RADIUS = 16;
const SEARCH_BORDER = 1.5;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PAGE },
  contentColumn: {
    width: "100%",
    maxWidth: MAX_CONTENT_W,
    alignSelf: "center",
  },
  flex1: { flex: 1 },
  fill: { width: "100%", height: "100%" },
  center: { alignItems: "center", justifyContent: "center" },
  rtlFlip: { transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] },

  /* ───────────── Header ───────────── */
  header: { backgroundColor: PAGE, paddingBottom: 4 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: HEADER_GRID.gap,
    overflow: "visible",
    zIndex: 400,
  },
  brandSlot: {
    width: HEADER_GRID.brand,
    height: HEADER_GRID.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  brandLogo: { width: HEADER_GRID.brand, height: HEADER_GRID.brand },
  topMeta: { flex: 1, justifyContent: "center", minWidth: 0 },

  greetingSmall: {
    color: MUTED,
    fontSize: 12.5,
    fontWeight: "500",
    letterSpacing: 0.2,
    fontFamily: FONT,
  },
  userName: {
    marginTop: 1,
    fontSize: 18,
    fontWeight: "800",
    color: INK,
    letterSpacing: -0.4,
    fontFamily: FONT,
  },

  bellCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    overflow: "visible",
    zIndex: 401,
  },
  bellSlot: {
    width: HEADER_GRID.bell,
    height: HEADER_GRID.bell,
    borderRadius: HEADER_GRID.bell / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: HAIRLINE,
    overflow: "visible",
    ...shadowSoft,
  },
  accountSlot: { alignItems: "center", justifyContent: "center" },

  avatarRing: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: LIME,
    backgroundColor: PAGE,
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CHARCOAL,
  },
  avatarInitial: { color: LIME, fontWeight: "800", fontFamily: FONT },

  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 20,
  },
  headerSearchPill: {
    flex: 1,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: SEARCH_RADIUS,
    backgroundColor: "transparent",
    borderWidth: SEARCH_BORDER,
    borderColor: SURFACE_DEEP,
  },
  headerSearchText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    color: MUTED,
    fontFamily: FONT,
  },
  filterBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: LIME,
    ...shadowSoft,
  },

  /* ───────────── Category tiles ───────────── */
  tileScroll: { marginTop: 20, flexGrow: 0 },
  tileSkelRow: { flexDirection: "row", marginTop: 20, paddingVertical: 8 },
  tileCol: { alignItems: "center" },
  tileBack: {
    position: "absolute",
    top: 0,
    end: 0,
  },
  tileImage: {
    position: "absolute",
    bottom: 0,
    start: 0,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: SURFACE,
    borderWidth: 2,
    borderColor: CARD,
    ...tileLift,
  },
  tileLabel: {
    marginTop: 10,
    fontSize: 11.5,
    lineHeight: 14.5,
    fontWeight: "700",
    color: INK,
    textAlign: "center",
    letterSpacing: -0.1,
    paddingHorizontal: 2,
    fontFamily: FONT,
  },
  tileLabelSkeleton: {
    marginTop: 10,
    width: 36,
    height: 8,
    borderRadius: 4,
    backgroundColor: SKELETON,
  },

  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: SURFACE,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: INK_SOFT,
    maxWidth: 140,
    fontFamily: FONT,
  },

  bannerWrap: { marginTop: 20 },

  /* ───────────── Sticky bar ───────────── */
  stickyBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: PAGE,
    paddingBottom: 10,
    zIndex: 100,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: SURFACE_DEEP,
    ...shadowLift,
  },
  stickyInner: {
    width: "100%",
    maxWidth: MAX_CONTENT_W,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stickyLogo: { width: 40, height: 40 },
  stickySearch: {
    flex: 1,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderColor: SURFACE_DEEP,
  },
  stickySearchText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "500",
    color: MUTED,
    fontFamily: FONT,
  },
  stickyBell: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: HAIRLINE,
    ...shadowSoft,
  },

  /* ───────────── Search modal ───────────── */
  modalRoot: { flex: 1 },
  backdrop: { backgroundColor: BACKDROP },
  modalKav: { flex: 1 },
  modalKavDialog: { alignItems: "center", justifyContent: "center" },
  sheet: { backgroundColor: PAGE, overflow: "hidden", flexShrink: 1 },
  panelBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  panelBarDialog: { paddingHorizontal: 24, paddingTop: 22 },
  panelInput: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    paddingHorizontal: 16,
    borderRadius: SEARCH_RADIUS,
    backgroundColor: "transparent",
    borderWidth: SEARCH_BORDER,
    borderColor: SURFACE_DEEP,
  },
  panelInputFocused: {
    borderColor: INK,
    backgroundColor: "transparent",
  },
  panelTextInput: {
    flex: 1,
    height: "100%",
    fontSize: 15,
    fontWeight: "500",
    color: INK,
    paddingVertical: 0,
    fontFamily: FONT,
  },
  panelClear: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: MUTED,
  },
  panelCancel: { fontSize: 14.5, fontWeight: "700", color: INK, fontFamily: FONT },
  panelLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    color: MUTED,
    marginTop: 20,
    marginBottom: 10,
    fontFamily: FONT,
  },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  panelEmpty: {
    textAlign: "center",
    color: MUTED,
    fontSize: 14,
    marginTop: 40,
    fontFamily: FONT,
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  resultThumb: {
    width: 62,
    height: 62,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: SURFACE,
  },
  resultInfo: { flex: 1 },
  resultName: { fontSize: 14.5, fontWeight: "600", color: INK, fontFamily: FONT },
  resultPrice: { fontSize: 14, fontWeight: "800", color: INK, marginTop: 2, fontFamily: FONT },

  /* ───────────── Sections ───────────── */
  section: { marginTop: SECTION_GAP },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 18,
  },
  sectionTexts: { flex: 1 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  sectionRail: { width: 4, height: 22, borderRadius: 2 },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: INK,
    fontFamily: FONT,
  },
  sectionSubtitle: {
    marginTop: 4,
    marginStart: 14,
    fontSize: 13,
    fontWeight: "400",
    color: MUTED,
    fontFamily: FONT,
  },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingBottom: 2,
  },
  seeAllText: { fontSize: 13.5, fontWeight: "700", color: INK, fontFamily: FONT },
  seeAllIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: LIME,
  },

  railSeparator: { width: RAIL_GAP },

  /* ───────────── Product card ───────────── */
  cardImageBox: {
    borderRadius: IMG_RADIUS,
    overflow: "hidden",
    backgroundColor: SURFACE,
  },
  offerBadge: {
    position: "absolute",
    top: 10,
    start: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: LIME,
  },
  offerText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: INK,
    letterSpacing: 0.2,
    fontFamily: FONT,
  },
  cardHeart: {
    position: "absolute",
    top: 10,
    end: 10,
    backgroundColor: "rgba(255,255,255,0.95)",
  },
  cardGo: {
    position: "absolute",
    end: 10,
    bottom: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: LIME,
    ...shadowSoft,
  },
  cardInfo: { paddingTop: 11, paddingHorizontal: 2 },
  cardCategory: {
    fontSize: 11,
    fontWeight: "600",
    color: MUTED,
    marginBottom: 3,
    letterSpacing: 0.3,
    fontFamily: FONT,
  },
  cardName: {
    fontSize: 14.5,
    fontWeight: "600",
    color: INK,
    lineHeight: 19,
    letterSpacing: -0.15,
    fontFamily: FONT,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginTop: 6,
  },
  priceCurrent: { fontSize: 16, fontWeight: "800", color: INK, fontFamily: FONT },
  priceCurrency: { fontSize: 11, fontWeight: "600", color: MUTED, fontFamily: FONT },
  priceOld: {
    fontSize: 12,
    fontWeight: "500",
    color: STRIKE,
    textDecorationLine: "line-through",
    fontFamily: FONT,
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  metaText: {
    fontSize: 11.5,
    fontWeight: "500",
    color: MUTED,
    flex: 1,
    fontFamily: FONT,
  },

  /* ───────────── Featured ───────────── */
  featuredWrap: { marginBottom: 22, alignItems: "flex-start" },
  featured: {
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: SURFACE,
  },
  featuredBadge: {
    position: "absolute",
    top: 12,
    start: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 11,
    backgroundColor: LIME,
  },
  featuredBadgeText: { fontSize: 12, fontWeight: "800", color: INK, fontFamily: FONT },
  featuredBody: {
    flex: 1,
    padding: 22,
    justifyContent: "center",
    gap: 6,
  },
  featuredName: {
    fontSize: 19,
    fontWeight: "700",
    color: INK,
    letterSpacing: -0.3,
    fontFamily: FONT,
  },
  featuredPriceRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  featuredPrice: {
    fontSize: 24,
    fontWeight: "800",
    color: INK,
    letterSpacing: -0.5,
    fontFamily: FONT,
  },
  featuredCurrency: { fontSize: 13, fontWeight: "600", color: MUTED, fontFamily: FONT },
  featuredOld: {
    fontSize: 13,
    fontWeight: "500",
    color: STRIKE,
    textDecorationLine: "line-through",
    fontFamily: FONT,
  },
  featuredCta: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    marginTop: 10,
    paddingHorizontal: 18,
    height: 42,
    borderRadius: 14,
    backgroundColor: LIME,
  },
  featuredCtaText: { fontSize: 13.5, fontWeight: "800", color: INK, fontFamily: FONT },

  /* ───────────── Sell block (modern) ───────────── */
  sellWrap: { marginTop: SECTION_GAP },
  sellCard: {
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: CHARCOAL,
    ...shadowLift,
  },
  sellBg: {
    width: "100%",
    minHeight: 230,
    justifyContent: "flex-end",
  },
  sellInner: {
    padding: 24,
    gap: 12,
  },
  sellInnerPressed: {
    opacity: 0.96,
  },

  /* Eyebrow — clean label, no icon */
  sellEyebrow: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.32)",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  sellEyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: LIME,
  },
  sellEyebrowText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: WHITE,
    letterSpacing: 1.2,
    fontFamily: FONT,
  },

  sellTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: WHITE,
    letterSpacing: -0.6,
    lineHeight: 31,
    fontFamily: FONT,
  },
  sellSubtitle: {
    fontSize: 13.5,
    fontWeight: "500",
    color: "rgba(255,255,255,0.78)",
    lineHeight: 19,
    fontFamily: FONT,
  },

  sellCtaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  sellCtaBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: LIME,
  },
  sellCtaText: {
    fontSize: 14.5,
    fontWeight: "900",
    color: CHARCOAL,
    letterSpacing: -0.2,
    fontFamily: FONT,
  },
  sellCtaArrow: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: LIME,
  },

  /* ───────────── Just Added ───────────── */
  jaList: { flexDirection: "row", flexWrap: "wrap", gap: JA_GAP },
  jaImageBox: {
    borderRadius: JA_RADIUS,
    overflow: "hidden",
    backgroundColor: SURFACE,
  },
  jaTagRow: {
    position: "absolute",
    top: 14,
    start: 14,
    end: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  jaPill: {
    maxWidth: "70%",
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.95)",
  },
  jaPillText: { fontSize: 13, fontWeight: "600", color: INK, fontFamily: FONT },
  jaDiscountPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: LIME,
  },
  jaDiscountText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: INK,
    fontFamily: FONT,
  },

  heartBtn: {
    alignItems: "center",
    justifyContent: "center",
  },
  jaHeart: {
    position: "absolute",
    top: 12,
    end: 12,
    backgroundColor: "rgba(255,255,255,0.95)",
  },
  jaDots: {
    position: "absolute",
    bottom: 14,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  jaDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.65)",
  },
  jaDotActive: { width: 22, backgroundColor: LIME },

  jaInfo: { paddingTop: 14, paddingHorizontal: 2 },
  jaPriceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  jaPriceLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  jaPrice: {
    fontSize: 25,
    fontWeight: "800",
    color: INK,
    letterSpacing: -0.8,
    fontFamily: FONT,
  },
  jaCurrency: { fontSize: 14, fontWeight: "500", color: MUTED, fontFamily: FONT },
  jaOldPrice: {
    marginStart: 4,
    fontSize: 13,
    fontWeight: "500",
    color: STRIKE,
    textDecorationLine: "line-through",
    fontFamily: FONT,
  },
  jaNewChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: LIME,
  },
  jaNewChipText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: INK,
    fontFamily: FONT,
  },
  jaName: {
    marginTop: 10,
    fontSize: 17,
    fontWeight: "600",
    color: INK,
    letterSpacing: -0.25,
    fontFamily: FONT,
  },
  jaMetaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 6 },
  jaMetaText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "400",
    color: MUTED,
    fontFamily: FONT,
  },

  jaMoreBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 54,
    borderRadius: 16,
    backgroundColor: CHARCOAL,
  },
  jaMoreText: { fontSize: 15, fontWeight: "700", color: WHITE, fontFamily: FONT },

  /* ───────────── Skeletons & empty ───────────── */
  skeletonRow: { flexDirection: "row", gap: RAIL_GAP },
  skeletonImage: { borderRadius: IMG_RADIUS, backgroundColor: SKELETON },
  skeletonLine: {
    height: 12,
    borderRadius: 6,
    backgroundColor: SKELETON,
    marginTop: 8,
    width: "80%",
  },
  skeletonLineShort: { width: "50%" },
  emptyText: {
    textAlign: "center",
    color: MUTED,
    fontSize: 14,
    marginTop: 32,
    fontFamily: FONT,
  },
});