import React, {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Animated,
  FlatList,
  I18nManager,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
} from "react-native";

import { LinearGradient } from "expo-linear-gradient";
import axios from "axios";

import { navigateFromSlider } from "../../navigation/sliderNavigation";
import { API_URL } from "../../constants/config";

// =====================================================
// CONFIG
// =====================================================

const WHITE = "#FFFFFF";
const YELLOW = "#FFD21F";
const INK = "#14201A";
const BANNER_BG = "#1F7A45"; // fallback tint before image loads

const RTL = I18nManager.isRTL;

const PAGE_PADDING = 16;
const SLIDE_GAP = 12;
const BANNER_HEIGHT = 150;
const SLIDE_DURATION = 5000;
const LIST_VERTICAL_PAD = 8;
const CARD_RADIUS = 22;

// Scrim strength — tweak once, applies to every slide.
const SCRIM_COLORS = [
  "rgba(0,0,0,0.68)",
  "rgba(0,0,0,0.34)",
  "rgba(0,0,0,0.05)",
];
const SCRIM_LOCATIONS = [0, 0.55, 1];

// =====================================================
// MODULE CACHE — shared across remounts
// =====================================================

let slidersCache = null;
let slidersRequest = null;

const formatSlides = (data) => {
  if (!Array.isArray(data)) return [];

  return data.map((item) => ({
    key: String(item.id),
    id: item.id,
    image: item.image ? { uri: item.image } : null,
    eyebrow: item.eyebrow || "",
    title: item.title || "",
    cta: item.cta || "",
    route: item.route || null,
    routeParams: item.route_params || {},
  }));
};

const getSliders = async () => {
  if (slidersCache !== null) return slidersCache;

  if (!slidersRequest) {
    slidersRequest = axios
      .get(`${API_URL}/sliders`, { timeout: 15000 })
      .then((response) => {
        const formatted = formatSlides(response.data?.sliders);
        slidersCache = formatted;
        return formatted;
      })
      .catch((error) => {
        console.log(
          "BANNER SLIDERS ERROR:",
          error.response?.data || error.message
        );
        return [];
      })
      .finally(() => {
        slidersRequest = null;
      });
  }

  return slidersRequest;
};

const preloadImages = (slides) => {
  slides.forEach((slide) => {
    if (!slide.image?.uri) return;
    Image.prefetch(slide.image.uri).catch(() => {});
  });
};

// =====================================================
// DOTS
// =====================================================

const Dots = memo(function Dots({ count, scrollX, step }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = scrollX.addListener(({ value }) => {
      const next = Math.max(0, Math.min(count - 1, Math.round(value / step)));
      setActive((prev) => (prev === next ? prev : next));
    });
    return () => scrollX.removeListener(id);
  }, [scrollX, step, count]);

  return (
    <View style={styles.dotsRow} pointerEvents="none">
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={[styles.dot, i === active && styles.dotActive]} />
      ))}
    </View>
  );
});

// =====================================================
// SCRIM — half-dark, directional (dark on text side)
// =====================================================

const Scrim = memo(function Scrim() {
  return (
    <>
      {/* Primary directional scrim: strong on text side, clear on image side */}
      <LinearGradient
        pointerEvents="none"
        colors={SCRIM_COLORS}
        locations={SCRIM_LOCATIONS}
        start={{ x: RTL ? 1 : 0, y: 0.5 }}
        end={{ x: RTL ? 0 : 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Bottom shelf: guarantees contrast behind the CTA row */}
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(0,0,0,0.0)", "rgba(0,0,0,0.42)"]}
        locations={[0.55, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </>
  );
});

// =====================================================
// SINGLE SLIDE
// =====================================================

const Slide = memo(function Slide({
  slide,
  index,
  width,
  step,
  scrollX,
  onCtaPress,
}) {
  const [imageError, setImageError] = useState(false);

  const animatedStyle = useMemo(() => {
    const inputRange = [
      (index - 1) * step,
      index * step,
      (index + 1) * step,
    ];

    return {
      opacity: scrollX.interpolate({
        inputRange,
        outputRange: [0.82, 1, 0.82],
        extrapolate: "clamp",
      }),
      transform: [
        {
          scale: scrollX.interpolate({
            inputRange,
            outputRange: [0.97, 1, 0.97],
            extrapolate: "clamp",
          }),
        },
      ],
    };
  }, [index, step, scrollX]);

  const hasImage = !!slide.image && !imageError;

  return (
    <Animated.View style={[styles.card, { width }, animatedStyle]}>
      <View style={styles.cardInner}>
        {hasImage ? (
          <Image
            source={slide.image}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            fadeDuration={0}
            onError={() => setImageError(true)}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.cardFallback]} />
        )}

        {/* Half-dark scrim so text always reads over the photo */}
        <Scrim />

        <View style={styles.bannerText}>
          {!!slide.eyebrow && (
            <Text style={styles.bannerEyebrow} numberOfLines={1}>
              {slide.eyebrow}
            </Text>
          )}

          <Text style={styles.bannerTitle} numberOfLines={3}>
            {slide.title}
          </Text>

          {!!slide.cta && (
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.bannerCta}
              onPress={() => onCtaPress(slide)}
            >
              <Text style={styles.bannerCtaText}>{slide.cta}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Animated.View>
  );
});

// =====================================================
// SEPARATOR
// =====================================================

const Separator = memo(() => <View style={{ width: SLIDE_GAP }} />);

// =====================================================
// BANNER SLIDER
// =====================================================

const BannerSlider = forwardRef(function BannerSlider(
  { navigation, onCtaPress, slides: fallbackSlides },
  ref
) {
  const { width: screenWidth } = useWindowDimensions();

  const slideWidth = screenWidth - PAGE_PADDING * 2;
  const step = slideWidth + SLIDE_GAP;

  const [apiSlides, setApiSlides] = useState([]);
  const [loading, setLoading] = useState(true);

  const listRef = useRef(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const activeRef = useRef(0);
  const timerRef = useRef(null);
  const pausedRef = useRef(false);
  const mountedRef = useRef(false);

  // ===================================================
  // FETCH ONCE + PRELOAD
  // ===================================================

  useEffect(() => {
    mountedRef.current = true;

    const load = async () => {
      const data = await getSliders();
      if (!mountedRef.current) return;

      setApiSlides(data);
      setLoading(false);
      preloadImages(data);
    };

    load();

    return () => {
      mountedRef.current = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  // ===================================================
  // FALLBACK
  // ===================================================

  const slides = useMemo(() => {
    if (apiSlides.length > 0) return apiSlides;

    return (fallbackSlides || []).map((slide) => ({
      key: String(slide.key),
      id: slide.key,
      image: slide.image || null,
      eyebrow: slide.eyebrow || "",
      title: slide.title || "",
      cta: slide.cta || "",
      route: slide.route || null,
      routeParams: slide.routeParams || {},
    }));
  }, [apiSlides, fallbackSlides]);

  // ===================================================
  // AUTOPLAY
  // ===================================================

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleNext = useCallback(() => {
    clearTimer();
    if (slides.length <= 1 || pausedRef.current) return;

    timerRef.current = setTimeout(() => {
      if (pausedRef.current) return;

      const next = (activeRef.current + 1) % slides.length;
      listRef.current?.scrollToOffset({
        offset: next * step,
        animated: true,
      });

      // Safety fallback if no momentum event fires
      scheduleNext();
    }, SLIDE_DURATION);
  }, [slides.length, step, clearTimer]);

  useEffect(() => {
    if (!loading) scheduleNext();
    return clearTimer;
  }, [loading, scheduleNext, clearTimer]);

  // ===================================================
  // PARENT CONTROLS
  // ===================================================

  useImperativeHandle(
    ref,
    () => ({
      pause: () => {
        pausedRef.current = true;
        clearTimer();
      },
      resume: () => {
        pausedRef.current = false;
        scheduleNext();
      },
    }),
    [clearTimer, scheduleNext]
  );

  // ===================================================
  // SCROLL
  // ===================================================

  const onScroll = useMemo(
    () =>
      Animated.event(
        [{ nativeEvent: { contentOffset: { x: scrollX } } }],
        {
          useNativeDriver: true,
          listener: (event) => {
            activeRef.current = Math.max(
              0,
              Math.min(
                slides.length - 1,
                Math.round(event.nativeEvent.contentOffset.x / step)
              )
            );
          },
        }
      ),
    [scrollX, step, slides.length]
  );

  const onScrollBeginDrag = useCallback(() => {
    clearTimer();
  }, [clearTimer]);

  const onMomentumScrollEnd = useCallback(
    (event) => {
      const index = Math.round(event.nativeEvent.contentOffset.x / step);
      activeRef.current = Math.max(0, Math.min(slides.length - 1, index));
      scheduleNext();
    },
    [step, slides.length, scheduleNext]
  );

  const onScrollEndDrag = useCallback(() => {
    scheduleNext();
  }, [scheduleNext]);

  // ===================================================
  // CTA
  // ===================================================

  const handleCtaPress = useCallback(
    (slide) => {
      if (onCtaPress) {
        onCtaPress(slide);
        return;
      }
      navigateFromSlider(slide);
    },
    [onCtaPress]
  );

  // ===================================================
  // FLATLIST
  // ===================================================

  const renderItem = useCallback(
    ({ item, index }) => (
      <Slide
        slide={item}
        index={index}
        width={slideWidth}
        step={step}
        scrollX={scrollX}
        onCtaPress={handleCtaPress}
      />
    ),
    [slideWidth, step, scrollX, handleCtaPress]
  );

  const keyExtractor = useCallback((item) => item.key, []);

  const getItemLayout = useCallback(
    (_, index) => ({ length: step, offset: step * index, index }),
    [step]
  );

  // ===================================================
  // LOADING / EMPTY
  // ===================================================

  if (loading && !slides.length) {
    return (
      <View style={[styles.loadingWrap, { paddingHorizontal: PAGE_PADDING }]}>
        <View style={[styles.cardInner, styles.loadingCard]}>
          <ActivityIndicator size="large" color={WHITE} />
        </View>
      </View>
    );
  }

  if (!slides.length) return null;

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <View style={styles.wrap}>
      <Animated.FlatList
        ref={listRef}
        data={slides}
        horizontal
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        getItemLayout={getItemLayout}
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        bounces={false}
        overScrollMode="never"
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollBeginDrag={onScrollBeginDrag}
        onScrollEndDrag={onScrollEndDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={5}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={Platform.OS === "android"}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={Separator}
      />

      {slides.length > 1 && (
        <Dots count={slides.length} scrollX={scrollX} step={step} />
      )}
    </View>
  );
});

export default memo(BannerSlider);

// =====================================================
// STYLES
// =====================================================

const SOFT_SHADOW = {
  shadowColor: "#0B2A1A",
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.07,
  shadowRadius: 12,
  elevation: 3,
};

const styles = StyleSheet.create({
  wrap: { marginTop: 0 },

  loadingWrap: { paddingVertical: LIST_VERTICAL_PAD },

  listContent: {
    paddingHorizontal: PAGE_PADDING,
    paddingVertical: LIST_VERTICAL_PAD,
  },

  card: {
    height: BANNER_HEIGHT,
    borderRadius: CARD_RADIUS,
    backgroundColor: BANNER_BG,
    ...SOFT_SHADOW,
  },

  cardInner: {
    flex: 1,
    borderRadius: CARD_RADIUS,
    overflow: "hidden",
    backgroundColor: BANNER_BG,
    justifyContent: "center",
  },

  cardFallback: {
    backgroundColor: BANNER_BG,
  },

  loadingCard: {
    height: BANNER_HEIGHT,
    alignItems: "center",
  },

  bannerText: {
    flex: 1,
    width: "100%",
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: RTL ? "flex-end" : "flex-start",
  },

  bannerEyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: WHITE,
    textShadowColor: "rgba(0,0,0,0.45)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },

  bannerTitle: {
    marginTop: 4,
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 26,
    letterSpacing: -0.4,
    color: WHITE,
    maxWidth: "72%",
    textAlign: RTL ? "right" : "left",
    textShadowColor: "rgba(0,0,0,0.55)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  bannerCta: {
    alignSelf: RTL ? "flex-end" : "flex-start",
    marginTop: 12,
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: YELLOW,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },

  bannerCtaText: {
    fontSize: 13,
    fontWeight: "900",
    color: INK,
  },

  dotsRow: {
    position: "absolute",
    end: PAGE_PADDING + 14,
    bottom: LIST_VERTICAL_PAD + 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.55)",
  },

  dotActive: {
    width: 16,
    backgroundColor: WHITE,
  },
});