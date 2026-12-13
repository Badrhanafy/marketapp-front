// screens/category/CategoryProductsScreen.js
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  memo,
} from "react";
import {
  View,
  Text,
  Image,
  ImageBackground,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Animated,
  Easing,
  I18nManager,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  Search,
  XCircle,
  MapPin,
  Heart,
  Eye,
  LayoutGrid,
  List as ListIcon,
  SearchX,
  WifiOff,
  RotateCcw,
  Flame,
} from "lucide-react-native";

import api from "../../api/client";
import { media_URL } from "../../constants/config";
import { useTheme } from "../../context/ThemeContext";

/* ══════════════════════════════════════════════════════════════
   1. CONSTANTS
   ══════════════════════════════════════════════════════════════ */
const PRIMARY = "#2563EB";
const PRIMARY_DARK = "#1D4ED8";
const PRIMARY_DEEP = "#0A2E9E";
const SKY = "#38A3FF";
const BLUE_SOFT = "#EFF6FF";
const BLUE_TINT = "#DBEAFE";

const PAGE_BG = "#F3F6FD";
const WHITE = "#FFFFFF";
const INK = "#0B1B3A";
const INK_SOFT = "#2F4170";
const MUTED = "#64748B";
const BORDER = "rgba(11, 27, 58, 0.08)";

const OFFER = "#FBBF24";
const OFFER_INK = "#78350F";
const RED = "#DC2626";

const HERO_GRADIENT = [PRIMARY_DEEP, PRIMARY_DARK, SKY];
const ON_HERO = "#FFFFFF";
const ON_HERO_SOFT = "rgba(255,255,255,0.85)";
const GLASS = "rgba(255,255,255,0.18)";
const GLASS_BORDER = "rgba(255,255,255,0.30)";

// Dark-to-transparent veil so the title stays readable on any category image
const HERO_VEIL = [
  "rgba(6,24,84,0.55)",
  "rgba(6,24,84,0.25)",
  "rgba(6,24,84,0.80)",
];
// Brand tint on top of the image
const HERO_TINT = ["rgba(37,99,235,0.35)", "rgba(56,163,255,0.10)"];

const PAGE_PADDING = 16;
const SEARCH_H = 54;
const SEARCH_OVERLAP = 27;
const HERO_RADIUS = 34;
const BACK_SIZE = 42;
const GRID_GAP = 14;
const GRID_ROW_GAP = 22;
const FEATURED_W = 150;
const STRETCH = 140;

const SORT_OPTIONS = [
  { value: "newest", key: "category.sortNewest", fallback: "Newest" },
  { value: "views", key: "category.sortPopular", fallback: "Popular" },
  { value: "price_asc", key: "category.sortPriceLow", fallback: "Price ↑" },
  { value: "price_desc", key: "category.sortPriceHigh", fallback: "Price ↓" },
];

/* ══════════════════════════════════════════════════════════════
   2. HELPERS
   ══════════════════════════════════════════════════════════════ */
const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
const stripSlash = (s) => (s?.endsWith("/") ? s.slice(0, -1) : s || "");

const storageUrl = (rawPath) => {
  if (!rawPath) return null;
  const str = String(rawPath);
  if (/^https?:\/\//i.test(str)) {
    return str
      .replace("localhost", "192.168.8.5")
      .replace("127.0.0.1", "192.168.8.8");
  }
  const cleaned = str.replace(/^\/+/, "").replace(/^storage\//, "");
  return `${stripSlash(media_URL)}/storage/${cleaned}`;
};

const getFirstImageUrl = (product) => {
  const media = product?.media;
  if (!Array.isArray(media) || media.length === 0) return null;
  const first = media.find((m) => m?.type === "image") || media[0];
  return storageUrl(first?.path || first?.url);
};

const toNumber = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};
const formatPrice = (v) => toNumber(v).toLocaleString();
const timeOf = (p) => {
  const ts = new Date(p?.created_at || 0).getTime();
  return Number.isFinite(ts) ? ts : 0;
};

const sortProducts = (list, sortBy) => {
  switch (sortBy) {
    case "price_asc":
      return list.sort((a, b) => toNumber(a.price) - toNumber(b.price));
    case "price_desc":
      return list.sort((a, b) => toNumber(b.price) - toNumber(a.price));
    case "views":
      return list.sort((a, b) => (b.views_count || 0) - (a.views_count || 0));
    case "newest":
    default:
      return list.sort((a, b) => timeOf(b) - timeOf(a) || b.id - a.id);
  }
};

/* ══════════════════════════════════════════════════════════════
   3. DATA HOOKS
   ══════════════════════════════════════════════════════════════ */
function useCategoryData(categoryName, t) {
  const [products, setProducts] = useState([]);
  const [categoryImage, setCategoryImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const response = await api.get(
        `/categories/${encodeURIComponent(categoryName)}`
      );
      const data = response.data?.products;
      setProducts(Array.isArray(data?.products) ? data.products : []);
      setCategoryImage(storageUrl(data?.icon));
    } catch (err) {
      console.log("CATEGORY ERROR:", err.response?.data || err.message);
      setError(
        err.response?.data?.message ||
          t("category.loadError", { defaultValue: "Unable to load products." })
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [categoryName, t]);

  useEffect(() => {
    setLoading(true);
    fetchData();
  }, [fetchData]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  const retry = useCallback(() => {
    setLoading(true);
    fetchData();
  }, [fetchData]);

  return { products, categoryImage, loading, refreshing, error, refresh, retry };
}

function useScreenTheme(colors, isDark) {
  return useMemo(
    () => ({
      pageBg: isDark ? colors.background : PAGE_BG,
      surface: isDark ? colors.surface : WHITE,
      primary: isDark ? "#3B82F6" : PRIMARY,
      blueText: isDark ? "#93C5FD" : PRIMARY_DARK,
      priceText: isDark ? "#93C5FD" : PRIMARY_DARK,
      blueSoft: isDark ? "rgba(59,130,246,0.16)" : BLUE_SOFT,
      blueTint: isDark ? "rgba(59,130,246,0.22)" : BLUE_TINT,
      blueChip: isDark ? "rgba(59,130,246,0.20)" : BLUE_TINT,
      titleText: isDark ? colors.text : INK,
      bodyText: isDark ? colors.textSecondary : INK_SOFT,
      mutedText: isDark ? colors.inactive : MUTED,
      cardBorder: isDark ? "rgba(255,255,255,0.07)" : BORDER,
      shadow: isDark ? "#000000" : PRIMARY_DARK,
    }),
    [colors, isDark]
  );
}

/* ══════════════════════════════════════════════════════════════
   4. SMALL PIECES
   ══════════════════════════════════════════════════════════════ */
function FadeInUp({ delay = 0, distance = 16, style, children }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 460,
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

const ProductImage = memo(function ProductImage({ product, theme }) {
  const uri = getFirstImageUrl(product);
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [uri]);

  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        style={styles.fill}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <View style={[styles.fill, styles.center]}>
      <Text style={[styles.fallbackText, { color: theme.blueText }]}>
        {(product?.name || "?").charAt(0).toUpperCase()}
      </Text>
    </View>
  );
});

/** Price rendered as a pill that sits on the image */
const PricePill = ({ price, currency }) => (
  <View style={styles.pricePill}>
    <Text style={styles.pricePillText} numberOfLines={1}>
      {formatPrice(price)} <Text style={styles.pricePillCur}>{currency}</Text>
    </Text>
  </View>
);

const LikesChip = ({ count }) => (
  <View style={styles.likesChip}>
    <Heart size={11} color={WHITE} fill={RED} />
    <Text style={styles.likesChipText}>{count || 0}</Text>
  </View>
);

const CityLine = ({ city, theme }) =>
  city ? (
    <View style={styles.cityLine}>
      <MapPin size={12} color={theme.primary} strokeWidth={2.6} />
      <Text
        style={[styles.cityText, { color: theme.mutedText }]}
        numberOfLines={1}
      >
        {city}
      </Text>
    </View>
  ) : (
    <View style={{ flex: 1 }} />
  );

/* ══════════════════════════════════════════════════════════════
   5. PRODUCT CARDS
   ══════════════════════════════════════════════════════════════ */

/* Grid: portrait 4:5 image, price pill + likes on the image */
const GridCard = memo(function GridCard({
  item,
  onPress,
  theme,
  gridW,
  currency,
}) {
  const imgH = Math.round(gridW * 1.2);
  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={onPress}
      style={{ width: gridW }}
      accessibilityRole="button"
      accessibilityLabel={item.name}
    >
      <View
        style={[
          styles.gridImage,
          { width: gridW, height: imgH, backgroundColor: theme.blueTint },
        ]}
      >
        <ProductImage product={item} theme={theme} />

        <LinearGradient
          colors={["rgba(6,24,84,0)", "rgba(6,24,84,0.55)"]}
          style={styles.gridShade}
          pointerEvents="none"
        />

        {item.condition ? (
          <View style={styles.conditionBadge}>
            <Text style={styles.conditionBadgeText}>{item.condition}</Text>
          </View>
        ) : null}

        <View style={styles.gridBottomRow}>
          <PricePill price={item.price} currency={currency} />
          <LikesChip count={item.likes_count} />
        </View>
      </View>

      <View style={styles.gridInfo}>
        <Text
          style={[styles.gridName, { color: theme.titleText }]}
          numberOfLines={2}
        >
          {item.name}
        </Text>
        <View style={styles.gridMeta}>
          <CityLine city={item.city} theme={theme} />
          <View style={styles.stat}>
            <Eye size={12} color={theme.mutedText} />
            <Text style={[styles.statText, { color: theme.mutedText }]}>
              {item.views_count || 0}
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
});

/* List: wide card, big image left, details right */
const ListCard = memo(function ListCard({
  item,
  onPress,
  theme,
  imageW,
  currency,
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={[
        styles.listCard,
        {
          backgroundColor: theme.surface,
          borderColor: theme.cardBorder,
          shadowColor: theme.shadow,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={item.name}
    >
      <View
        style={[
          styles.listImage,
          { width: imageW, height: imageW, backgroundColor: theme.blueTint },
        ]}
      >
        <ProductImage product={item} theme={theme} />
      </View>

      <View style={styles.listInfo}>
        <View style={styles.listTop}>
          <Text
            style={[styles.listName, { color: theme.titleText }]}
            numberOfLines={2}
          >
            {item.name}
          </Text>
          {item.condition ? (
            <View
              style={[styles.conditionChip, { backgroundColor: theme.blueChip }]}
            >
              <Text style={[styles.conditionText, { color: theme.blueText }]}>
                {item.condition}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={[styles.listPrice, { color: theme.priceText }]}>
          {formatPrice(item.price)}{" "}
          <Text style={[styles.currency, { color: theme.mutedText }]}>
            {currency}
          </Text>
        </Text>

        <View style={styles.listBottom}>
          <CityLine city={item.city} theme={theme} />
          <View style={styles.stat}>
            <Heart size={13} color={RED} fill={RED} />
            <Text style={[styles.statText, { color: theme.bodyText }]}>
              {item.likes_count || 0}
            </Text>
          </View>
          <View style={styles.stat}>
            <Eye size={13} color={theme.mutedText} />
            <Text style={[styles.statText, { color: theme.bodyText }]}>
              {item.views_count || 0}
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
});

/* Featured: compact tile for the "Trending" rail */
const FeaturedCard = memo(function FeaturedCard({
  item,
  onPress,
  theme,
  currency,
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={onPress}
      style={{ width: FEATURED_W }}
      accessibilityRole="button"
      accessibilityLabel={item.name}
    >
      <View
        style={[
          styles.featuredImage,
          { backgroundColor: theme.blueTint },
        ]}
      >
        <ProductImage product={item} theme={theme} />
        <LinearGradient
          colors={["rgba(6,24,84,0)", "rgba(6,24,84,0.65)"]}
          style={styles.gridShade}
          pointerEvents="none"
        />
        <View style={styles.featuredPrice}>
          <PricePill price={item.price} currency={currency} />
        </View>
      </View>
      <Text
        style={[styles.featuredName, { color: theme.titleText }]}
        numberOfLines={1}
      >
        {item.name}
      </Text>
    </TouchableOpacity>
  );
});

/* ══════════════════════════════════════════════════════════════
   6. LOADING / EMPTY STATES
   ══════════════════════════════════════════════════════════════ */
function SkeletonList({ theme, imageW, gridW, mode }) {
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

  const bar = (w, h = 11, mt = 8) => (
    <View
      style={{
        width: w,
        height: h,
        marginTop: mt,
        borderRadius: 6,
        backgroundColor: theme.blueTint,
      }}
    />
  );

  if (mode === "grid") {
    return (
      <View style={styles.skelGrid}>
        {[0, 1, 2, 3].map((i) => (
          <Animated.View key={i} style={{ width: gridW, opacity: pulse }}>
            <View
              style={{
                width: gridW,
                height: Math.round(gridW * 1.2),
                borderRadius: 26,
                backgroundColor: theme.blueTint,
              }}
            />
            {bar("80%", 11, 10)}
            {bar("45%", 11, 8)}
          </Animated.View>
        ))}
      </View>
    );
  }

  return (
    <View>
      {[0, 1, 2, 3].map((i) => (
        <Animated.View
          key={i}
          style={[
            styles.listCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.cardBorder,
              opacity: pulse,
            },
          ]}
        >
          <View
            style={{
              width: imageW,
              height: imageW,
              borderRadius: 18,
              backgroundColor: theme.blueTint,
            }}
          />
          <View style={{ flex: 1, justifyContent: "center", gap: 12 }}>
            {bar("80%", 11, 0)}
            {bar("45%", 14, 0)}
            {bar("60%", 11, 0)}
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

function EmptyState({
  theme,
  t,
  categoryName,
  query,
  searching,
  error,
  hasProducts,
  onClearSearch,
  onRetry,
}) {
  if (error && !hasProducts) {
    return (
      <View style={styles.empty}>
        <View style={[styles.emptyIcon, { backgroundColor: theme.blueTint }]}>
          <WifiOff size={28} color={RED} />
        </View>
        <Text style={[styles.emptyTitle, { color: theme.titleText }]}>
          {error}
        </Text>
        <TouchableOpacity activeOpacity={0.85} onPress={onRetry}>
          <LinearGradient
            colors={[PRIMARY_DARK, SKY]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.retryButton}
          >
            <RotateCcw size={16} color={WHITE} strokeWidth={2.5} />
            <Text style={styles.retryText}>
              {t("common.tryAgain", { defaultValue: "Try again" })}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.blueTint }]}>
        <SearchX size={28} color={theme.blueText} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.titleText }]}>
        {searching
          ? t("category.noMatches", { defaultValue: "No matches" })
          : t("category.noProducts", { defaultValue: "No products yet" })}
      </Text>
      <Text style={[styles.emptyText, { color: theme.mutedText }]}>
        {searching
          ? t("category.noMatchesText", {
              name: categoryName,
              query: query.trim(),
              defaultValue: `Nothing in ${categoryName} matches “${query.trim()}”. Try another name or city.`,
            })
          : t("category.noProductsText", {
              name: categoryName,
              defaultValue: `There are no products in ${categoryName} right now. Pull down to refresh or check back later.`,
            })}
      </Text>
      {searching ? (
        <TouchableOpacity onPress={onClearSearch} style={styles.emptyReset}>
          <Text style={[styles.clearAll, { color: theme.blueText }]}>
            {t("products.resetAll", { defaultValue: "Reset" })}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════
   7. HERO (uses ONLY the category image) + STICKY BAR + BACK
   ══════════════════════════════════════════════════════════════ */
function Hero({
  height,
  insets,
  imageUrl,
  title,
  countLabel,
  loading,
  translateY,
  scaleY,
  textOpacity,
  textShift,
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [imageUrl]);

  const showImage = !!imageUrl && !failed;

  const content = (
    <>
      {showImage ? (
        <LinearGradient
          colors={HERO_TINT}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <LinearGradient
        colors={showImage ? HERO_VEIL : ["rgba(0,0,0,0)", "rgba(0,0,0,0)"]}
        locations={showImage ? [0, 0.5, 1] : undefined}
        style={StyleSheet.absoluteFill}
      />
    </>
  );

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.header,
        { height, transform: [{ translateY }, { scaleY }] },
      ]}
    >
      {showImage ? (
        <ImageBackground
          source={{ uri: imageUrl }}
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
          onError={() => setFailed(true)}
        >
          {content}
        </ImageBackground>
      ) : (
        // No category image (or it failed): clean brand gradient
        <LinearGradient
          colors={HERO_GRADIENT}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}

      <Animated.View
        style={[
          styles.heroRow,
          {
            paddingTop: insets.top + 8,
            opacity: textOpacity,
            transform: [{ translateY: textShift }],
          },
        ]}
      >
        <View style={{ width: BACK_SIZE + 12 }} />
        <View style={styles.heroTitleBlock}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {!loading ? (
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{countLabel}</Text>
            </View>
          ) : null}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

function StickyBar({ height, insets, title, opacity, shift }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.stickyBar, { height, opacity }]}
    >
      <LinearGradient
        colors={HERO_GRADIENT}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        style={[
          styles.stickyTitleWrap,
          { paddingTop: insets.top + 8, transform: [{ translateY: shift }] },
        ]}
      >
        <Text style={styles.stickyTitle} numberOfLines={1}>
          {title}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

/* ══════════════════════════════════════════════════════════════
   8. LIST HEADER (search, sort, trending, results row)
   ══════════════════════════════════════════════════════════════ */
const SortPill = memo(function SortPill({ label, active, onPress, theme }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.pill,
        {
          backgroundColor: active ? theme.primary : theme.surface,
          borderColor: active ? theme.primary : theme.cardBorder,
        },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text
        style={[styles.pillText, { color: active ? WHITE : theme.bodyText }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
});

function ViewToggle({ viewMode, onChange, theme }) {
  return (
    <View
      style={[
        styles.toggle,
        { backgroundColor: theme.surface, borderColor: theme.cardBorder },
      ]}
    >
      {[
        { key: "grid", Icon: LayoutGrid },
        { key: "list", Icon: ListIcon },
      ].map(({ key, Icon }) => {
        const active = viewMode === key;
        return (
          <TouchableOpacity
            key={key}
            activeOpacity={0.8}
            onPress={() => onChange(key)}
            style={[styles.toggleBtn, active && { backgroundColor: theme.primary }]}
            accessibilityRole="button"
            accessibilityLabel={key}
            accessibilityState={{ selected: active }}
          >
            <Icon
              size={16}
              color={active ? WHITE : theme.mutedText}
              strokeWidth={2.4}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function ListHeader({
  theme,
  t,
  categoryName,
  query,
  setQuery,
  searching,
  sortBy,
  setSortBy,
  viewMode,
  setViewMode,
  loading,
  hasProducts,
  resultCount,
  trending,
  currency,
  onOpen,
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View>
      {/* Search pill */}
      <View
        style={[
          styles.searchContainer,
          {
            backgroundColor: theme.surface,
            borderColor: focused ? theme.primary : theme.cardBorder,
            shadowColor: theme.shadow,
          },
        ]}
      >
        <Search
          size={20}
          color={focused ? theme.primary : theme.bodyText}
          strokeWidth={2.3}
        />
        <TextInput
          style={[styles.searchInput, { color: theme.titleText }]}
          placeholder={t("category.searchIn", {
            name: categoryName,
            defaultValue: `Search in ${categoryName}`,
          })}
          placeholderTextColor={theme.mutedText}
          value={query}
          onChangeText={setQuery}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          returnKeyType="search"
          autoCorrect={false}
          selectionColor={theme.primary}
        />
        {searching ? (
          <TouchableOpacity
            onPress={() => setQuery("")}
            hitSlop={8}
            style={styles.clearBtn}
            accessibilityRole="button"
            accessibilityLabel="Clear"
          >
            <XCircle size={19} color={theme.mutedText} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Sort rail */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.railScroll}
        contentContainerStyle={styles.railContent}
        keyboardShouldPersistTaps="handled"
      >
        {SORT_OPTIONS.map((o) => (
          <SortPill
            key={o.value}
            theme={theme}
            label={t(o.key, { defaultValue: o.fallback })}
            active={sortBy === o.value}
            onPress={() => setSortBy(o.value)}
          />
        ))}
      </ScrollView>

      {/* Trending rail (only when browsing, not searching) */}
      {!loading && !searching && trending.length > 0 ? (
        <View style={styles.trendingWrap}>
          <View style={styles.sectionHead}>
            <Flame size={16} color={OFFER_INK} fill={OFFER} />
            <Text style={[styles.sectionTitle, { color: theme.titleText }]}>
              {t("category.trending", { defaultValue: "Trending" })}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.trendingScroll}
            contentContainerStyle={styles.trendingContent}
          >
            {trending.map((item) => (
              <FeaturedCard
                key={item.id}
                item={item}
                theme={theme}
                currency={currency}
                onPress={() => onOpen(item.id)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Count + view toggle */}
      {!loading && hasProducts ? (
        <View style={styles.resultsRow}>
          <Text style={[styles.resultsText, { color: theme.mutedText }]}>
            {t("products.results", {
              count: resultCount,
              defaultValue: "{{count}} items",
            })}
          </Text>
          <ViewToggle viewMode={viewMode} onChange={setViewMode} theme={theme} />
        </View>
      ) : (
        <View style={{ height: 14 }} />
      )}
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════
   9. SCREEN
   ══════════════════════════════════════════════════════════════ */
export default function CategoryProductsScreen({ route, navigation }) {
  const { categoryName } = route.params;

  const { t } = useTranslation();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const theme = useScreenTheme(colors, isDark);

  const { products, categoryImage, loading, refreshing, error, refresh, retry } =
    useCategoryData(categoryName, t);

  /* ---- UI state ---- */
  const [sortBy, setSortBy] = useState("newest");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState("grid");

  /* ---- Geometry ---- */
  const HEADER_H = insets.top + 150;
  const LIST_TOP = HEADER_H - SEARCH_OVERLAP;
  const STICKY_H = insets.top + 8 + BACK_SIZE + 10;

  const isList = viewMode === "list";
  const numColumns = isList ? 1 : width >= 768 ? 3 : 2;
  const gridW = Math.floor(
    (width - PAGE_PADDING * 2 - GRID_GAP * (numColumns - 1)) / numColumns
  );
  const imageW = clamp(Math.round(width * 0.32), 108, 150);
  const currency = t("common.currency", { defaultValue: "DH" });

  /* ---- Scroll animation (native-driver safe) ---- */
  const scrollY = useRef(new Animated.Value(0)).current;
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
      }),
    [scrollY]
  );

  const heroTranslateY = scrollY.interpolate({
    inputRange: [-STRETCH, 0, HEADER_H],
    outputRange: [STRETCH / 2, 0, -HEADER_H],
    extrapolate: "clamp",
  });
  const heroScaleY = scrollY.interpolate({
    inputRange: [-STRETCH, 0],
    outputRange: [1 + STRETCH / HEADER_H, 1],
    extrapolate: "clamp",
  });
  const heroTextOpacity = scrollY.interpolate({
    inputRange: [0, HEADER_H * 0.45],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const heroTextShift = scrollY.interpolate({
    inputRange: [0, HEADER_H * 0.45],
    outputRange: [0, -14],
    extrapolate: "clamp",
  });
  const stickyOpacity = scrollY.interpolate({
    inputRange: [HEADER_H * 0.55, HEADER_H * 0.8],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const stickyShift = scrollY.interpolate({
    inputRange: [HEADER_H * 0.55, HEADER_H * 0.8],
    outputRange: [-12, 0],
    extrapolate: "clamp",
  });

  /* ---- Derived data ---- */
  const searching = query.trim().length > 0;

  const visibleProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? products.filter(
          (p) =>
            (p.name || "").toLowerCase().includes(q) ||
            (p.city || "").toLowerCase().includes(q)
        )
      : [...products];
    return sortProducts(list, sortBy);
  }, [products, sortBy, query]);

  // Top 6 most viewed (only meaningful with enough products)
  const trending = useMemo(() => {
    if (products.length < 6) return [];
    return [...products]
      .filter((p) => (p.views_count || 0) > 0)
      .sort((a, b) => (b.views_count || 0) - (a.views_count || 0))
      .slice(0, 6);
  }, [products]);

  const countLabel = t("category.productsCount", {
    count: products.length,
    defaultValue:
      products.length === 1 ? "1 product" : `${products.length} products`,
  });

  const openProduct = useCallback(
    (id) => navigation.navigate("ProductDetails", { productId: id }),
    [navigation]
  );

  /* ---- Rendering ---- */
  const renderItem = useCallback(
    ({ item, index }) => {
      const onPress = () => openProduct(item.id);
      return (
        <FadeInUp delay={Math.min(index, 6) * 70}>
          {isList ? (
            <ListCard
              item={item}
              theme={theme}
              imageW={imageW}
              currency={currency}
              onPress={onPress}
            />
          ) : (
            <GridCard
              item={item}
              theme={theme}
              gridW={gridW}
              currency={currency}
              onPress={onPress}
            />
          )}
        </FadeInUp>
      );
    },
    [isList, theme, imageW, gridW, currency, openProduct]
  );

  const emptyComponent = loading ? (
    <SkeletonList
      theme={theme}
      imageW={imageW}
      gridW={gridW}
      mode={viewMode}
    />
  ) : (
    <EmptyState
      theme={theme}
      t={t}
      categoryName={categoryName}
      query={query}
      searching={searching}
      error={error}
      hasProducts={products.length > 0}
      onClearSearch={() => setQuery("")}
      onRetry={retry}
    />
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.pageBg }]}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />

      <Hero
        height={HEADER_H}
        insets={insets}
        imageUrl={categoryImage}
        title={categoryName}
        countLabel={countLabel}
        loading={loading}
        translateY={heroTranslateY}
        scaleY={heroScaleY}
        textOpacity={heroTextOpacity}
        textShift={heroTextShift}
      />

      <StickyBar
        height={STICKY_H}
        insets={insets}
        title={categoryName}
        opacity={stickyOpacity}
        shift={stickyShift}
      />

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => navigation.goBack()}
        style={[styles.backBtn, { top: insets.top + 8 }]}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <ChevronLeft
          size={22}
          color={ON_HERO}
          strokeWidth={2.6}
          style={styles.rtlFlip}
        />
      </TouchableOpacity>

      <Animated.FlatList
        key={`cols-${numColumns}`}
        data={loading ? [] : visibleProducts}
        keyExtractor={(item) => String(item.id)}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? styles.gridRow : undefined}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.list,
          { paddingTop: LIST_TOP, paddingBottom: insets.bottom + 40 },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={WHITE}
            colors={[PRIMARY]}
            progressBackgroundColor={WHITE}
            progressViewOffset={HEADER_H}
          />
        }
        ListHeaderComponent={
          <ListHeader
            theme={theme}
            t={t}
            categoryName={categoryName}
            query={query}
            setQuery={setQuery}
            searching={searching}
            sortBy={sortBy}
            setSortBy={setSortBy}
            viewMode={viewMode}
            setViewMode={setViewMode}
            loading={loading}
            hasProducts={products.length > 0}
            resultCount={visibleProducts.length}
            trending={trending}
            currency={currency}
            onOpen={openProduct}
          />
        }
        ListEmptyComponent={emptyComponent}
      />
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════
   10. STYLES
   ══════════════════════════════════════════════════════════════ */
const styles = StyleSheet.create({
  container: { flex: 1 },
  fill: { width: "100%", height: "100%" },
  center: { alignItems: "center", justifyContent: "center" },
  rtlFlip: { transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] },

  /* Hero */
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: PRIMARY_DEEP,
    borderBottomLeftRadius: HERO_RADIUS,
    borderBottomRightRadius: HERO_RADIUS,
    overflow: "hidden",
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: PAGE_PADDING,
  },
  heroTitleBlock: {
    flex: 1,
    minHeight: BACK_SIZE,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  title: {
    color: ON_HERO,
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: -0.8,
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  countPill: {
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
  },
  countPillText: { color: ON_HERO_SOFT, fontSize: 12.5, fontWeight: "700" },

  /* Back + compact bar */
  backBtn: {
    position: "absolute",
    start: PAGE_PADDING,
    zIndex: 30,
    width: BACK_SIZE,
    height: BACK_SIZE,
    borderRadius: BACK_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
  },
  stickyBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    elevation: 6,
    overflow: "hidden",
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  stickyTitleWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: PAGE_PADDING + BACK_SIZE + 12,
    paddingBottom: 10,
  },
  stickyTitle: {
    color: ON_HERO,
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.3,
  },

  /* Search / sort / results row */
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: SEARCH_H,
    paddingHorizontal: 18,
    borderRadius: SEARCH_H / 2,
    borderWidth: 1.5,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    paddingVertical: 0,
    height: "100%",
  },
  clearBtn: { padding: 2 },

  railScroll: { flexGrow: 0, marginHorizontal: -PAGE_PADDING, marginTop: 16 },
  railContent: { paddingHorizontal: PAGE_PADDING, paddingBottom: 4, gap: 8 },
  pill: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pillText: { fontSize: 13.5, fontWeight: "800" },
  clearAll: { fontSize: 13, fontWeight: "800", paddingHorizontal: 6 },

  resultsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    marginBottom: 14,
  },
  resultsText: { fontSize: 13.5, fontWeight: "700" },
  toggle: {
    flexDirection: "row",
    padding: 3,
    borderRadius: 14,
    borderWidth: 1,
    gap: 2,
  },
  toggleBtn: {
    width: 36,
    height: 32,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },

  /* Trending */
  trendingWrap: { marginTop: 22 },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  sectionTitle: { fontSize: 16, fontWeight: "900", letterSpacing: -0.3 },
  trendingScroll: {
    flexGrow: 0,
    marginHorizontal: -PAGE_PADDING,
    marginTop: 12,
  },
  trendingContent: { paddingHorizontal: PAGE_PADDING, gap: 12 },
  featuredImage: {
    width: FEATURED_W,
    height: FEATURED_W,
    borderRadius: 22,
    overflow: "hidden",
  },
  featuredPrice: { position: "absolute", bottom: 8, start: 8 },
  featuredName: {
    marginTop: 8,
    marginHorizontal: 2,
    fontSize: 13.5,
    fontWeight: "700",
  },

  /* List container */
  list: { paddingHorizontal: PAGE_PADDING, flexGrow: 1 },
  gridRow: { gap: GRID_GAP, marginBottom: GRID_ROW_GAP },
  skelGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GRID_GAP,
    rowGap: GRID_ROW_GAP,
  },

  /* Shared bits */
  fallbackText: { fontSize: 34, fontWeight: "800" },
  currency: { fontSize: 11, fontWeight: "700" },
  stat: { flexDirection: "row", alignItems: "center", gap: 4 },
  statText: { fontSize: 12, fontWeight: "700" },
  cityLine: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4 },
  cityText: { fontSize: 12, fontWeight: "600", flexShrink: 1 },

  pricePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: WHITE,
  },
  pricePillText: { fontSize: 13.5, fontWeight: "900", color: PRIMARY_DARK },
  pricePillCur: { fontSize: 10.5, fontWeight: "800", color: MUTED },
  likesChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: "rgba(11,27,58,0.55)",
  },
  likesChipText: { color: WHITE, fontSize: 11, fontWeight: "800" },

  /* Grid card */
  gridImage: { borderRadius: 26, overflow: "hidden" },
  gridShade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "45%",
  },
  gridBottomRow: {
    position: "absolute",
    start: 10,
    end: 10,
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  conditionBadge: {
    position: "absolute",
    top: 10,
    start: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: OFFER,
  },
  conditionBadgeText: {
    fontSize: 10.5,
    fontWeight: "900",
    color: OFFER_INK,
    textTransform: "capitalize",
  },
  gridInfo: { paddingTop: 10, paddingHorizontal: 4 },
  gridName: {
    fontSize: 14.5,
    fontWeight: "700",
    lineHeight: 19,
    letterSpacing: -0.2,
  },
  gridMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 6,
  },

  /* List card */
  listCard: {
    flexDirection: "row",
    borderRadius: 24,
    borderWidth: 1,
    padding: 10,
    gap: 12,
    marginBottom: 12,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  listImage: { borderRadius: 18, overflow: "hidden" },
  listInfo: { flex: 1, paddingVertical: 2, justifyContent: "space-between" },
  listTop: { gap: 6, alignItems: "flex-start" },
  listName: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  listPrice: { fontSize: 18, fontWeight: "900", marginTop: 4 },
  listBottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 8,
  },
  conditionChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
  },
  conditionText: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "capitalize",
  },

  /* Empty / error */
  empty: { alignItems: "center", marginTop: 50, paddingHorizontal: 30 },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 17, fontWeight: "800", textAlign: "center" },
  emptyText: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
    lineHeight: 20,
  },
  emptyReset: { marginTop: 14, padding: 8 },
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
    paddingHorizontal: 24,
    height: 48,
    borderRadius: 24,
  },
  retryText: { color: WHITE, fontWeight: "800", fontSize: 14 },
});