// screens/nearby/NearbyScreen.js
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
  FlatList,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import {
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Tag,
  ChevronRight,
  Heart,
  Eye,
  Settings as SettingsIcon,
  MapPinned,
  Globe2,
} from "lucide-react-native";

import api from "../../api/client";
import { media_URL } from "../../constants/config";
import useUserLocation from "../../hooks/useUserLocation";
import { useResponsiveLayout } from "../../hooks/useResponsiveLayout";

/* ──────────────────────────────────────────────────────────────
   THEME — mirrors HomeScreen blue system
   ────────────────────────────────────────────────────────────── */
const PRIMARY = "#2563EB";
const PRIMARY_DARK = "#1D4ED8";
const PRIMARY_DEEP = "#0A2E9E";
const BLUE_SOFT = "#EFF6FF";
const BLUE_TINT = "#DBEAFE";

const PAGE_BG = "#F3F6FD";
const WHITE = "#FFFFFF";

const INK = "#0B1B3A";
const MUTED = "#64748B";
const STRIKE = "#94A3B8";
const BORDER = "rgba(11, 27, 58, 0.08)";

const GREEN = "#22C55E";
const GREEN_SOFT = "#DCFCE7";

/* "far" accent (products > 100 km) */
const FAR = "#F59E0B";
const FAR_SOFT = "#FEF3C7";
const FAR_INK = "#92400E";

/* ──────────────────────────────────────────────────────────────
   RADIUS MODEL
   ────────────────────────────────────────────────────────────── */
const DEFAULT_RADIUS = 20;
const FAR_THRESHOLD_KM = 100;
const ALL_DISTANCES = "all";
const RADIUS_OPTIONS = [5, 10, 20, 50, 100, ALL_DISTANCES];

const isAllDistances = (r) => r === ALL_DISTANCES;

const numericRadius = (r) =>
  isAllDistances(r) ? 0 : Number(r) || DEFAULT_RADIUS;

const formatRadius = (r) => (isAllDistances(r) ? "All" : String(r));

const buildRequestParams = (loc, r) => {
  const params = {
    latitude: loc.latitude,
    longitude: loc.longitude,
  };
  if (!isAllDistances(r)) {
    params.radius = numericRadius(r);
  }
  // "all" mode omits `radius`. If your API requires it, use e.g. 100000.
  return params;
};

/** Shared near/far classification — used by BOTH map and cards. */
const getProductFlags = (product) => {
  const dist = Number(product?.distance);
  const hasDistance = Number.isFinite(dist);
  return {
    distanceKm: hasDistance ? dist : null,
    isFar: hasDistance && dist > FAR_THRESHOLD_KM,
  };
};

/* ──────────────────────────────────────────────────────────────
   LAYOUT
   The map fills everything under the radius bar; the sheet floats
   on top of it. The sheet starts COLLAPSED (just the handle + title)
   so the map gets the whole screen.
   ────────────────────────────────────────────────────────────── */
const SNAP_COLLAPSED = 0.17;
const SNAP_MID = 0.45;
const SNAP_EXPANDED = 0.85;
const SNAPS = [SNAP_COLLAPSED, SNAP_MID, SNAP_EXPANDED];

/* Pin image loading */
const PIN_IMAGE_CONCURRENCY = 4;
const PIN_IMAGE_TIMEOUT_MS = 12000;
const PIN_IMAGE_MAX_BYTES = 3 * 1024 * 1024;
const PIN_CACHE_LIMIT = 120;

/* ──────────────────────────────────────────────────────────────
   HELPERS
   ────────────────────────────────────────────────────────────── */
const stripSlash = (s) => (s?.endsWith("/") ? s.slice(0, -1) : s || "");

const isAbsoluteUrl = (s) => /^https?:\/\//i.test(String(s || ""));

const fixHost = (u) =>
  String(u)
    .replace("localhost", "192.168.8.5")
    .replace("127.0.0.1", "192.168.8.8");

/** Same strategy as Home/Products screens (media_URL), with fallbacks. */
const resolveMediaUrl = (media) => {
  if (!media) return null;

  if (media.path) {
    const raw = String(media.path);
    if (isAbsoluteUrl(raw)) return fixHost(raw);

    const cleaned = raw.replace(/^\/+/, "").replace(/^storage\//, "");
    const base =
      stripSlash(media_URL) ||
      (api?.defaults?.baseURL || "").replace(/\/api\/?$/, "");
    return fixHost(`${stripSlash(base)}/storage/${cleaned}`);
  }

  if (media.url && isAbsoluteUrl(media.url)) return fixHost(media.url);

  return null;
};

const getProductImage = (p) => {
  const media = p?.media;
  if (!Array.isArray(media) || media.length === 0) return null;
  const first = media.find((m) => m?.type === "image") || media[0];
  return resolveMediaUrl(first);
};

const getProductCoordinates = (p) => {
  const lat = Number(p?.latitude);
  const lng = Number(p?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { latitude: lat, longitude: lng };
};

const extractProductArray = (payload) => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.products)) return payload.products;
  if (Array.isArray(payload.products?.data)) return payload.products.data;
  return [];
};

const coordKey = (loc) =>
  loc ? `${loc.latitude.toFixed(5)},${loc.longitude.toFixed(5)}` : "";

/** Safe JSON for embedding inside an inline <script>. */
const toScriptJson = (value) =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

/* ──────────────────────────────────────────────────────────────
   Image → data URI (done in React Native, NOT in the WebView)

   Why: the WebView page is served from https://localhost, so it hits
   mixed-content / cleartext / host-resolution problems when loading
   photos straight from your API. React Native's fetch uses the same
   network stack as <Image>, which already works in the cards. We
   download there, then hand the bytes to the map as a data: URI.
   ────────────────────────────────────────────────────────────── */
const blobToDataUri = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(blob);
  });

const withTimeout = (promise, ms) =>
  new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      }
    );
  });

const fetchAsDataUri = async (url) => {
  const response = await withTimeout(fetch(url), PIN_IMAGE_TIMEOUT_MS);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const blob = await response.blob();
  if (!blob || blob.size === 0) throw new Error("empty image");
  if (blob.size > PIN_IMAGE_MAX_BYTES) throw new Error("image too large");
  const dataUri = await blobToDataUri(blob);
  if (typeof dataUri !== "string" || !dataUri.startsWith("data:")) {
    throw new Error("bad data uri");
  }
  return dataUri;
};

/* ──────────────────────────────────────────────────────────────
   LEAFLET HTML
   - Selection is NOT baked in (applied with __setSelected).
   - Images are NOT baked in (pushed later with __setImage).
   → The map never reloads when you tap a pin or an image arrives.
   ────────────────────────────────────────────────────────────── */
const buildLeafletHtml = ({ user, products, radius, initialInset }) => {
  const safeUser = user
    ? { latitude: user.latitude, longitude: user.longitude }
    : null;

  const safeProducts = products.map((p) => {
    const { isFar } = getProductFlags(p);
    return {
      id: p.id,
      name: p.name || "",
      price: p.price ?? null,
      lat: Number(p.latitude),
      lng: Number(p.longitude),
      far: isFar,
    };
  });

  const drawRadiusCircle = !isAllDistances(radius);
  const radiusKm = numericRadius(radius);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; margin: 0; padding: 0; }
    .leaflet-container { background: #E8F0FF; font-family: -apple-system, system-ui, Segoe UI, Roboto, sans-serif; }

    .user-dot { width: 22px; height: 22px; border-radius: 50%; background: rgba(37,99,235,0.22); border: 2px solid #fff; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.3); }
    .user-dot-inner { width: 12px; height: 12px; border-radius: 50%; background: ${PRIMARY}; border: 2px solid #fff; }

    .pin {
      position: relative; box-sizing: border-box;
      width: 46px; height: 46px; border-radius: 50%;
      background: ${PRIMARY_DARK}; color: #fff;
      display: flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 900;
      border: 3px solid #fff;
      box-shadow: 0 3px 10px rgba(10,46,158,0.4);
      transition: transform .15s ease, border-color .15s ease;
    }
    .pin .pin-img {
      position: absolute; top: 0; left: 0; width: 100%; height: 100%;
      border-radius: 50%; object-fit: cover; display: block;
      background: #DBEAFE;
    }
    .pin .pin-label { position: relative; z-index: 1; }
    .pin.has-img .pin-label { display: none; }

    .pin.selected { border-color: ${GREEN}; transform: scale(1.18); box-shadow: 0 4px 14px rgba(34,197,94,0.55); }

    .pin.far { border: 3px dashed ${FAR}; background: ${FAR}; box-shadow: 0 3px 10px rgba(146,64,14,0.4); }
    .pin.far.selected { border: 3px solid ${GREEN}; }
    .pin.far::after {
      content: ""; position: absolute; top: -8px; left: -8px; right: -8px; bottom: -8px; border-radius: 50%;
      border: 2px dashed rgba(245,158,11,0.6);
      animation: pulse 2.2s ease-out infinite;
      pointer-events: none;
    }
    @keyframes pulse {
      0% { transform: scale(0.9); opacity: 0.9; }
      100% { transform: scale(1.35); opacity: 0; }
    }

    .leaflet-popup-content { margin: 6px 10px; font-size: 12px; font-weight: 700; color: ${INK}; white-space: nowrap; }
    .popup-price { color: ${PRIMARY_DARK}; font-weight: 800; }
    .popup-far { color: ${FAR_INK}; font-size: 10px; font-weight: 800; margin-inline-start: 4px; }
    .leaflet-popup-content-wrapper { border-radius: 10px; background: #fff; box-shadow: 0 4px 14px rgba(10,46,158,0.18); }
    .leaflet-popup-tip { background: #fff; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      var user = ${toScriptJson(safeUser)};
      var products = ${toScriptJson(safeProducts)};
      var radiusKm = ${radiusKm};
      var drawRadiusCircle = ${drawRadiusCircle};
      var initialInset = ${Math.max(0, Math.round(initialInset || 0))};

      var map = L.map('map', { zoomControl: false, attributionControl: true, preferCanvas: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);

      var bounds = [];
      var markers = {}; // id -> { marker, el }

      function fitPadding(inset) {
        return {
          paddingTopLeft: [40, 70],
          paddingBottomRight: [40, 40 + (inset || 0)],
          maxZoom: 15
        };
      }

      if (user && isFinite(user.latitude) && isFinite(user.longitude)) {
        if (drawRadiusCircle) {
          L.circle([user.latitude, user.longitude], {
            radius: radiusKm * 1000,
            color: '${PRIMARY}', weight: 2, dashArray: '6 6',
            fillColor: '${PRIMARY}', fillOpacity: 0.06
          }).addTo(map);
        }
        var userIcon = L.divIcon({
          className: '',
          html: '<div class="user-dot"><div class="user-dot-inner"></div></div>',
          iconSize: [22, 22], iconAnchor: [11, 11]
        });
        L.marker([user.latitude, user.longitude], { icon: userIcon, interactive: false }).addTo(map);
        bounds.push([user.latitude, user.longitude]);
      }

      function buildPin(p) {
        var label = typeof p.price === 'number' && p.price > 0 ? String(Math.round(p.price)) : '•';
        var el = document.createElement('div');
        el.className = 'pin' + (p.far ? ' far' : '');
        var span = document.createElement('span');
        span.className = 'pin-label';
        span.textContent = label;
        el.appendChild(span);
        return el;
      }

      products.forEach(function (p) {
        if (!isFinite(p.lat) || !isFinite(p.lng)) return;
        bounds.push([p.lat, p.lng]);

        var el = buildPin(p);
        var icon = L.divIcon({
          className: '',
          html: el,
          iconSize: [46, 46],
          iconAnchor: [23, 23]
        });
        var marker = L.marker([p.lat, p.lng], { icon: icon }).addTo(map);
        markers[String(p.id)] = { marker: marker, el: el };

        var popupHtml = '<div>' +
          (p.name || 'Product') +
          (p.price ? ' · <span class="popup-price">' + p.price + ' DH</span>' : '') +
          (p.far ? '<span class="popup-far">100+ km</span>' : '') +
          '</div>';
        marker.bindPopup(popupHtml);
        marker.on('click', function () {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'pinClick', id: p.id }));
          }
        });
      });

      if (bounds.length > 1) map.fitBounds(bounds, fitPadding(initialInset));
      else if (bounds.length === 1) map.setView(bounds[0], 13);
      else map.setView([31.7917, -7.0926], 6);

      setTimeout(function () {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
        }
      }, 100);

      /* Put a photo inside a pin. src is a data: URI (preferred) or a URL. */
      window.__setImage = function (id, src) {
        var m = markers[String(id)];
        if (!m || !src) return;

        var old = m.el.querySelector('.pin-img');
        if (old && old.parentNode) old.parentNode.removeChild(old);
        m.el.classList.remove('has-img');

        var shrunk = false;
        var img = new Image();
        img.className = 'pin-img';
        img.alt = '';
        img.onload = function () {
          // Downscale big data URIs once so many pins stay light.
          if (!shrunk && src.indexOf('data:') === 0 && img.naturalWidth > 160) {
            try {
              var c = document.createElement('canvas');
              c.width = 96; c.height = 96;
              var ctx = c.getContext('2d');
              var s = Math.min(img.naturalWidth, img.naturalHeight);
              ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 96, 96);
              shrunk = true;
              img.src = c.toDataURL('image/jpeg', 0.82);
              return;
            } catch (e) { /* keep original */ }
          }
          m.el.classList.add('has-img');
        };
        img.onerror = function () {
          m.el.classList.remove('has-img');
          if (img.parentNode) img.parentNode.removeChild(img);
        };
        m.el.appendChild(img);
        img.src = src;
      };

      /* inset = px of the map currently hidden by the bottom sheet */
      window.__setSelected = function (id, pan, inset) {
        var key = id == null ? null : String(id);
        Object.keys(markers).forEach(function (k) {
          var m = markers[k];
          var on = k === key;
          m.el.classList.toggle('selected', on);
          m.marker.setZIndexOffset(on ? 1000 : 0);
        });
        if (pan && key && markers[key]) {
          var pt = map.latLngToContainerPoint(markers[key].marker.getLatLng());
          var size = map.getSize();
          var targetY = (size.y - (inset || 0)) / 2;
          map.panBy([pt.x - size.x / 2, pt.y - targetY], { animate: true, duration: 0.4 });
        }
      };

      window.__recenterOnUser = function (inset) {
        if (!user) return;
        var z = 13;
        var p = map.project([user.latitude, user.longitude], z);
        p.y += (inset || 0) / 2;
        map.flyTo(map.unproject(p, z), z, { duration: 0.6 });
      };

      window.__fitAll = function (inset) {
        if (bounds.length > 1) map.fitBounds(bounds, fitPadding(inset));
        else if (bounds.length === 1) map.setView(bounds[0], 13);
      };

      window.__invalidateSize = function () {
        setTimeout(function () { map.invalidateSize(); }, 50);
      };
    })();
  </script>
</body>
</html>`;
};

/* ──────────────────────────────────────────────────────────────
   SMALL PRESENTATIONAL PIECES
   ────────────────────────────────────────────────────────────── */
const RadiusPill = ({ value, active, onPress }) => {
  const far = isAllDistances(value);
  const label = `${formatRadius(value)}${far ? "" : " km"}`;
  const bg = active ? (far ? FAR : PRIMARY) : far ? FAR_SOFT : BLUE_SOFT;
  const borderColor = active
    ? far
      ? FAR
      : PRIMARY
    : far
    ? "#FDE68A"
    : BLUE_TINT;
  const textColor = active ? WHITE : far ? FAR_INK : PRIMARY_DARK;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[styles.radiusPill, { backgroundColor: bg, borderColor }]}
    >
      <Text style={[styles.radiusPillText, { color: textColor }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const DistanceBadge = ({ product }) => {
  const { distanceKm, isFar } = getProductFlags(product);
  if (distanceKm == null) return null;

  const bg = isFar ? FAR_SOFT : GREEN_SOFT;
  const ink = isFar ? FAR_INK : PRIMARY_DARK;

  return (
    <View style={[styles.distanceBadge, { backgroundColor: bg }]}>
      {isFar ? (
        <Globe2 size={10} color={ink} strokeWidth={2.5} />
      ) : (
        <Navigation size={10} color={ink} strokeWidth={2.5} />
      )}
      <Text style={[styles.distanceText, { color: ink }]}>
        {distanceKm.toFixed(0)} km
      </Text>
    </View>
  );
};

/* ──────────────────────────────────────────────────────────────
   SCREEN
   ────────────────────────────────────────────────────────────── */
const NearbyScreen = ({ navigation }) => {
  const webRef = useRef(null);
  const listRef = useRef(null);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { height: SCREEN_HEIGHT, contentPaddingBottom } = useResponsiveLayout();

  const {
    location,
    loading: loadingLocation,
    refreshing,
    error: locationError,
    permission,
    servicesOn,
    refresh: refreshLocation,
    openSettings,
  } = useUserLocation();

  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  const [mapReady, setMapReady] = useState(false);

  const locationKey = coordKey(location);
  const allMode = isAllDistances(radius);

  /* ── Bottom sheet (starts collapsed) ── */
  const collapsedPx = SCREEN_HEIGHT * SNAP_COLLAPSED;
  const sheetHeight = useSharedValue(collapsedPx);
  const startSheetHeight = useSharedValue(0);
  // JS-side mirror of where the sheet is heading (px), used to keep
  // pins/centering out from under the sheet.
  const sheetPxRef = useRef(collapsedPx);

  const rememberSheet = useCallback((px) => {
    sheetPxRef.current = px;
  }, []);

  const moveSheetTo = useCallback(
    (fraction) => {
      const px = SCREEN_HEIGHT * fraction;
      sheetPxRef.current = px;
      sheetHeight.value = withSpring(px, { damping: 22, stiffness: 200 });
    },
    [SCREEN_HEIGHT, sheetHeight]
  );

  const toggleSheet = useCallback(() => {
    const midPx = SCREEN_HEIGHT * SNAP_MID;
    moveSheetTo(sheetPxRef.current < midPx - 10 ? SNAP_MID : SNAP_COLLAPSED);
  }, [SCREEN_HEIGHT, moveSheetTo]);

  const sheetGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .onStart(() => {
        startSheetHeight.value = sheetHeight.value;
      })
      .onUpdate((e) => {
        const min = SCREEN_HEIGHT * SNAP_COLLAPSED;
        const max = SCREEN_HEIGHT * SNAP_EXPANDED;
        sheetHeight.value = Math.min(
          max,
          Math.max(min, startSheetHeight.value - e.translationY)
        );
      })
      .onEnd((e) => {
        const velocity = e.velocityY;
        let target;
        if (velocity < -500) {
          const candidates = SNAPS.filter(
            (s) => s * SCREEN_HEIGHT > sheetHeight.value + 10
          );
          target = (candidates[0] ?? SNAP_EXPANDED) * SCREEN_HEIGHT;
        } else if (velocity > 500) {
          const candidates = SNAPS.filter(
            (s) => s * SCREEN_HEIGHT < sheetHeight.value - 10
          ).reverse();
          target = (candidates[0] ?? SNAP_COLLAPSED) * SCREEN_HEIGHT;
        } else {
          let closest = SNAP_COLLAPSED * SCREEN_HEIGHT;
          let best = Infinity;
          for (const s of SNAPS) {
            const d = Math.abs(sheetHeight.value - s * SCREEN_HEIGHT);
            if (d < best) {
              best = d;
              closest = s * SCREEN_HEIGHT;
            }
          }
          target = closest;
        }
        sheetHeight.value = withSpring(target, {
          damping: 22,
          stiffness: 200,
        });
        runOnJS(rememberSheet)(target);
      });

    const tap = Gesture.Tap().onEnd((_e, success) => {
      if (success) runOnJS(toggleSheet)();
    });

    return Gesture.Race(pan, tap);
  }, [
    sheetHeight,
    startSheetHeight,
    SCREEN_HEIGHT,
    rememberSheet,
    toggleSheet,
  ]);

  const sheetStyle = useAnimatedStyle(() => ({ height: sheetHeight.value }));
  // Map buttons ride on top of the sheet as it moves.
  const controlsStyle = useAnimatedStyle(() => ({
    bottom: sheetHeight.value + 14,
  }));

  const notifyMapResize = useCallback(() => {
    webRef.current?.injectJavaScript(
      "window.__invalidateSize && window.__invalidateSize(); true;"
    );
  }, []);

  /* ── Fetch products ── */
  const requestToken = useRef(0);

  const getNearbyProducts = useCallback(async () => {
    if (!location) return;
    const token = ++requestToken.current;

    try {
      setLoadingProducts(true);
      const response = await api.get("/products/nearby", {
        params: buildRequestParams(location, radius),
      });
      if (token !== requestToken.current) return;
      setProducts(extractProductArray(response.data));
    } catch (error) {
      if (token !== requestToken.current) return;
      console.log(
        "NEARBY PRODUCTS ERROR:",
        error?.response?.data || error.message
      );
      Alert.alert(t("nearby.title"), t("nearby.noProductsNearby"));
      setProducts([]);
    } finally {
      if (token === requestToken.current) setLoadingProducts(false);
    }
  }, [location, radius, t]);

  useEffect(() => {
    if (!location) return;
    const id = setTimeout(getNearbyProducts, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationKey, radius]);

  /* ── Leaflet ── */
  const mapProducts = useMemo(
    () => products.filter((p) => !!getProductCoordinates(p)),
    [products]
  );

  const leafletHtml = useMemo(
    () =>
      buildLeafletHtml({
        user: location,
        products: mapProducts,
        radius,
        initialInset: SCREEN_HEIGHT * SNAP_COLLAPSED,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locationKey, mapProducts, radius, SCREEN_HEIGHT]
  );

  // A new HTML document means the map must report "ready" again.
  useEffect(() => {
    setMapReady(false);
  }, [leafletHtml]);

  /* ── Pin photos: download in RN, push into the map as data URIs ── */
  const imageCache = useRef({}); // url -> data URI (or the raw URL as a fallback)

  useEffect(() => {
    if (!mapReady) return undefined;
    let cancelled = false;

    const cache = imageCache.current;
    const keys = Object.keys(cache);
    if (keys.length > PIN_CACHE_LIMIT) {
      keys.slice(0, keys.length - PIN_CACHE_LIMIT).forEach((k) => {
        delete cache[k];
      });
    }

    const inject = (id, src) => {
      if (cancelled || !src) return;
      webRef.current?.injectJavaScript(
        `window.__setImage && window.__setImage(${JSON.stringify(
          id
        )}, ${JSON.stringify(src)}); true;`
      );
    };

    const pending = [];
    mapProducts.forEach((p) => {
      const url = getProductImage(p);
      if (!url) return;
      if (cache[url]) inject(p.id, cache[url]);
      else pending.push({ id: p.id, url });
    });

    let cursor = 0;
    const worker = async () => {
      while (!cancelled && cursor < pending.length) {
        const item = pending[cursor++];
        try {
          const dataUri = await fetchAsDataUri(item.url);
          cache[item.url] = dataUri;
          inject(item.id, dataUri);
        } catch (err) {
          console.log(
            "NEARBY PIN IMAGE — falling back to direct URL:",
            item.url,
            err?.message
          );
          // Last resort: let the WebView try the URL itself.
          cache[item.url] = item.url;
          inject(item.id, item.url);
        }
      }
    };

    for (let i = 0; i < PIN_IMAGE_CONCURRENCY; i += 1) worker();

    return () => {
      cancelled = true;
    };
  }, [mapReady, mapProducts]);

  /* ── Selection sync (no reload) ── */
  const pushSelection = useCallback((id, pan) => {
    webRef.current?.injectJavaScript(
      `window.__setSelected && window.__setSelected(${JSON.stringify(
        id ?? null
      )}, ${pan ? "true" : "false"}, ${Math.round(
        sheetPxRef.current
      )}); true;`
    );
  }, []);

  useEffect(() => {
    if (mapReady) pushSelection(selectedProductId, true);
  }, [selectedProductId, mapReady, pushSelection]);

  /* ── WebView messages ── */
  const onWebViewMessage = useCallback(
    (event) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg?.type === "ready") {
          setMapReady(true);
          return;
        }
        if (msg?.type === "pinClick" && msg.id != null) {
          // Lift the sheet first so the pan accounts for its new height.
          moveSheetTo(SNAP_MID);
          setSelectedProductId(msg.id);
          const idx = products.findIndex((p) => p.id === msg.id);
          if (idx >= 0 && listRef.current?.scrollToIndex) {
            try {
              listRef.current.scrollToIndex({
                index: idx,
                animated: true,
                viewPosition: 0.5,
              });
            } catch (_) {}
          }
        }
      } catch (_) {}
    },
    [products, moveSheetTo]
  );

  /* ── Map controls ── */
  const centerOnUser = useCallback(() => {
    if (!location) return refreshLocation();
    webRef.current?.injectJavaScript(
      `window.__recenterOnUser && window.__recenterOnUser(${Math.round(
        sheetPxRef.current
      )}); true;`
    );
  }, [location, refreshLocation]);

  const fitAllProducts = useCallback(() => {
    webRef.current?.injectJavaScript(
      `window.__fitAll && window.__fitAll(${Math.round(
        sheetPxRef.current
      )}); true;`
    );
  }, []);

  const focusProduct = useCallback(
    (product) => {
      setSelectedProductId(product.id);
      const idx = products.findIndex((p) => p.id === product.id);
      if (idx >= 0 && listRef.current?.scrollToIndex) {
        try {
          listRef.current.scrollToIndex({
            index: idx,
            animated: true,
            viewPosition: 0.5,
          });
        } catch (_) {}
      }
    },
    [products]
  );

  const openProduct = useCallback(
    (product) =>
      navigation.navigate("ProductDetails", { productId: product.id }),
    [navigation]
  );

  /* ── Product card ── */
  const renderProduct = useCallback(
    ({ item }) => {
      const image = getProductImage(item);
      const { isFar } = getProductFlags(item);
      const isSelected = selectedProductId === item.id;

      return (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => focusProduct(item)}
          style={[
            styles.productCard,
            {
              backgroundColor: isSelected ? BLUE_SOFT : WHITE,
              borderColor: isSelected ? PRIMARY : isFar ? FAR_SOFT : BORDER,
            },
          ]}
        >
          <View style={styles.productImageContainer}>
            {image ? (
              <Image
                source={{ uri: image }}
                style={styles.productImage}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.noImage}>
                <Tag size={24} color={STRIKE} />
              </View>
            )}
            <DistanceBadge product={item} />
          </View>

          <View style={styles.productInfo}>
            <Text
              numberOfLines={1}
              style={[styles.productName, { color: INK }]}
            >
              {item.name || t("createProduct.unnamedProduct")}
            </Text>
            <Text style={[styles.price, { color: PRIMARY_DARK }]}>
              {item.price
                ? `${Number(item.price).toLocaleString()} ${t(
                    "common.currency"
                  )}`
                : `— ${t("common.currency")}`}
            </Text>
            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <MapPin size={12} color={MUTED} />
                <Text
                  numberOfLines={1}
                  style={[styles.metaText, { color: MUTED }]}
                >
                  {item.city || item.user?.city || t("common.unknown")}
                </Text>
              </View>
              <View style={styles.metaItem}>
                <Heart size={12} color={MUTED} />
                <Text style={[styles.metaText, { color: MUTED }]}>
                  {item.likes_count ?? 0}
                </Text>
              </View>
              <View style={styles.metaItem}>
                <Eye size={12} color={MUTED} />
                <Text style={[styles.metaText, { color: MUTED }]}>
                  {item.views_count ?? 0}
                </Text>
              </View>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => openProduct(item)}
            style={styles.openButton}
            hitSlop={8}
          >
            <ChevronRight size={20} color={PRIMARY} />
          </TouchableOpacity>
        </TouchableOpacity>
      );
    },
    [selectedProductId, focusProduct, openProduct, t]
  );

  /* ── Early states ── */
  if (loadingLocation && !location) {
    return (
      <GestureHandlerRootView style={styles.root}>
        <View style={styles.loadingScreen}>
          <View style={styles.loadingIcon}>
            <LocateFixed size={30} color={PRIMARY} />
          </View>
          <Text style={styles.loadingTitle}>
            {t("nearby.findingLocation")}
          </Text>
          <Text style={styles.loadingSubtitle}>
            {t("nearby.findingLocationSub")}
          </Text>
          <ActivityIndicator
            size="small"
            color={PRIMARY}
            style={{ marginTop: 20 }}
          />
        </View>
      </GestureHandlerRootView>
    );
  }

  const showBlocker =
    !location &&
    (permission === "denied" || servicesOn === false || !!locationError);

  if (showBlocker) {
    const reason = !servicesOn
      ? t("nearby.locationDisabled")
      : permission === "denied"
      ? t("nearby.permissionDenied")
      : locationError || t("nearby.gpsUnavailable");

    return (
      <GestureHandlerRootView style={styles.root}>
        <View style={styles.blockerScreen}>
          <View style={styles.blockerIcon}>
            <MapPinned size={34} color={PRIMARY} />
          </View>
          <Text style={styles.blockerTitle}>
            {t("nearby.enableLocation")}
          </Text>
          <Text style={styles.blockerText}>{reason}</Text>
          <View style={styles.blockerButtons}>
            {(servicesOn === false || permission === "denied") && (
              <TouchableOpacity
                style={styles.blockerPrimary}
                onPress={openSettings}
              >
                <SettingsIcon size={16} color={WHITE} />
                <Text style={styles.blockerPrimaryText}>
                  {t("nearby.openSettings")}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.blockerSecondary}
              onPress={refreshLocation}
            >
              <RefreshCw size={16} color={PRIMARY_DARK} />
              <Text style={styles.blockerSecondaryText}>
                {t("common.tryAgain")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </GestureHandlerRootView>
    );
  }

  /* ── Derived labels ── */
  const sheetTitle = allMode
    ? t("nearby.allProducts", { defaultValue: "All products" })
    : t("nearby.productsNearYou");

  const sheetSubtitle = allMode
    ? t("nearby.allDistancesSub", {
        defaultValue: "Including products more than 100 km away",
      })
    : t("nearby.withinRadius", {
        radius,
        defaultValue: "Within {{radius}} km",
      });

  const counterLabel = allMode
    ? `All distances · ${mapProducts.length}`
    : t("nearby.nearbyCount", {
        count: mapProducts.length,
        defaultValue: "{{count}} nearby",
      });

  /* ── Main render ── */
  return (
    <GestureHandlerRootView style={styles.root}>
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* HEADER */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>{t("nearby.title")}</Text>
            <View style={styles.headerLocation}>
              <MapPin size={14} color={PRIMARY} fill={BLUE_TINT} />
              <Text style={styles.headerSubtitle}>
                {location
                  ? t("nearby.productsOnMap", {
                      count: mapProducts.length,
                      defaultValue: "{{count}} products on map",
                    })
                  : t("nearby.locating")}
              </Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.iconButton}
              onPress={fitAllProducts}
              disabled={mapProducts.length === 0}
            >
              <Navigation size={18} color={PRIMARY_DARK} />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.iconButton}
              onPress={refreshLocation}
            >
              {refreshing || loadingProducts ? (
                <ActivityIndicator size="small" color={PRIMARY_DARK} />
              ) : (
                <RefreshCw size={18} color={PRIMARY_DARK} />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* RADIUS PILLS */}
        <View style={styles.radiusBar}>
          <Text style={styles.radiusBarLabel}>{t("nearby.radius")}</Text>
          <View style={styles.radiusPills}>
            {RADIUS_OPTIONS.map((r) => (
              <RadiusPill
                key={String(r)}
                value={r}
                active={r === radius}
                onPress={() => setRadius(r)}
              />
            ))}
          </View>
        </View>

        {/* MAP — fills all remaining space; the sheet floats over it */}
        <View style={styles.mapWrapper} onLayout={notifyMapResize}>
          {location ? (
            <WebView
              ref={webRef}
              style={styles.map}
              originWhitelist={["*"]}
              source={{ html: leafletHtml, baseUrl: "https://localhost" }}
              onMessage={onWebViewMessage}
              javaScriptEnabled
              domStorageEnabled
              mixedContentMode="always"
              allowUniversalAccessFromFileURLs
              allowFileAccess
              startInLoadingState
              renderLoading={() => (
                <View style={styles.mapLoading}>
                  <ActivityIndicator color={PRIMARY} />
                </View>
              )}
              androidLayerType="hardware"
              setSupportMultipleWindows={false}
            />
          ) : (
            <View style={styles.mapError}>
              <LocateFixed size={32} color={STRIKE} />
              <Text style={styles.mapErrorText}>
                {t("nearby.waitingLocation")}
              </Text>
              <TouchableOpacity
                onPress={refreshLocation}
                style={styles.mapErrorRetry}
              >
                <RefreshCw size={14} color={WHITE} />
                <Text style={styles.mapErrorRetryText}>
                  {t("common.retry")}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          <View
            style={[
              styles.counterBadge,
              { backgroundColor: allMode ? FAR : PRIMARY_DARK },
            ]}
          >
            {allMode ? (
              <Globe2 size={13} color={WHITE} />
            ) : (
              <Search size={13} color={WHITE} />
            )}
            <Text style={styles.counterText}>{counterLabel}</Text>
          </View>

          <Animated.View style={[styles.mapControls, controlsStyle]}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.mapControl}
              onPress={centerOnUser}
            >
              {refreshing ? (
                <ActivityIndicator size="small" color={PRIMARY} />
              ) : (
                <LocateFixed size={20} color={PRIMARY_DARK} />
              )}
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* BOTTOM SHEET (starts collapsed) */}
        <Animated.View
          style={[
            styles.bottomSheet,
            sheetStyle,
            { paddingBottom: insets.bottom },
          ]}
        >
          {/* Handle + title are the drag / tap target */}
          <GestureDetector gesture={sheetGesture}>
            <View collapsable={false}>
              <View style={styles.sheetHandleHitArea}>
                <View style={styles.sheetHandle} />
              </View>

              <View style={styles.sheetHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetTitle}>{sheetTitle}</Text>
                  <Text style={styles.sheetSubtitle}>{sheetSubtitle}</Text>
                </View>
                <View
                  style={[
                    styles.radiusBadge,
                    { backgroundColor: allMode ? FAR_SOFT : GREEN_SOFT },
                  ]}
                >
                  {allMode ? (
                    <Globe2 size={12} color={FAR_INK} />
                  ) : (
                    <Navigation size={12} color={PRIMARY_DARK} />
                  )}
                  <Text
                    style={[
                      styles.radiusText,
                      { color: allMode ? FAR_INK : PRIMARY_DARK },
                    ]}
                  >
                    {formatRadius(radius)}
                    {allMode ? "" : " km"}
                  </Text>
                </View>
              </View>
            </View>
          </GestureDetector>

          {loadingProducts ? (
            <View style={styles.productsLoading}>
              <ActivityIndicator color={PRIMARY} size="small" />
              <Text style={styles.productsLoadingText}>
                {t("nearby.searching")}
              </Text>
            </View>
          ) : products.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Search size={26} color={PRIMARY} />
              </View>
              <Text style={styles.emptyTitle}>
                {t("nearby.noProductsNearby")}
              </Text>
              <Text style={styles.emptySubtitle}>
                {allMode
                  ? t("nearby.noProductsAtAll", {
                      defaultValue: "No products found at any distance.",
                    })
                  : t("nearby.noProductsSub", {
                      radius,
                      defaultValue:
                        "Try expanding your search radius to see more products.",
                    })}
              </Text>
              {!allMode && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.retryButton}
                  onPress={() => {
                    const numeric = RADIUS_OPTIONS.filter(
                      (r) => !isAllDistances(r)
                    );
                    const next =
                      numeric.find((r) => r > numericRadius(radius)) ??
                      ALL_DISTANCES;
                    setRadius(next);
                  }}
                >
                  <Navigation size={15} color={WHITE} />
                  <Text style={styles.retryText}>
                    {t("nearby.expandRadius")}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={products}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderProduct}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.productsList,
                { paddingBottom: contentPaddingBottom },
              ]}
              onScrollToIndexFailed={(info) => {
                setTimeout(() => {
                  listRef.current?.scrollToOffset({
                    offset: info.averageItemLength * info.index,
                    animated: true,
                  });
                }, 100);
              }}
            />
          )}
        </Animated.View>
      </View>
    </GestureHandlerRootView>
  );
};

export default NearbyScreen;

/* ──────────────────────────────────────────────────────────────
   STYLES
   ────────────────────────────────────────────────────────────── */
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE_BG },
  container: { flex: 1, backgroundColor: PAGE_BG },

  /* Loading */
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 35,
  },
  loadingIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    backgroundColor: BLUE_SOFT,
  },
  loadingTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: INK,
    letterSpacing: -0.3,
  },
  loadingSubtitle: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 21,
    color: MUTED,
  },

  /* Blocker */
  blockerScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    backgroundColor: PAGE_BG,
  },
  blockerIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    backgroundColor: BLUE_SOFT,
  },
  blockerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: INK,
    letterSpacing: -0.4,
  },
  blockerText: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
    marginTop: 8,
    color: MUTED,
  },
  blockerButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: 22,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  blockerPrimary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: PRIMARY_DARK,
  },
  blockerPrimaryText: { color: WHITE, fontWeight: "800", fontSize: 13 },
  blockerSecondary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: BLUE_TINT,
    backgroundColor: BLUE_SOFT,
  },
  blockerSecondaryText: {
    fontWeight: "800",
    fontSize: 13,
    color: PRIMARY_DARK,
  },

  /* Header */
  header: {
    paddingHorizontal: 18,
    paddingTop: Platform.OS === "android" ? 14 : 6,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: WHITE,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: INK,
    letterSpacing: -0.6,
  },
  headerLocation: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 3,
    gap: 5,
  },
  headerSubtitle: { fontSize: 12, fontWeight: "600", color: MUTED },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    backgroundColor: BLUE_SOFT,
    borderColor: BLUE_TINT,
  },

  /* Radius bar */
  radiusBar: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: WHITE,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  radiusBarLabel: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    color: MUTED,
  },
  radiusPills: { flexDirection: "row", gap: 6, flexWrap: "wrap", flex: 1 },
  radiusPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  radiusPillText: { fontSize: 11, fontWeight: "800" },

  /* Map (fills the remaining screen) */
  mapWrapper: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#E8F0FF",
  },
  map: { ...StyleSheet.absoluteFillObject },
  mapLoading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E8F0FF",
  },
  mapError: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: PAGE_BG,
  },
  mapErrorText: {
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 20,
    color: MUTED,
  },
  mapErrorRetry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 4,
    backgroundColor: PRIMARY_DARK,
  },
  mapErrorRetryText: { color: WHITE, fontWeight: "700", fontSize: 12 },
  mapControls: { position: "absolute", right: 15 },
  mapControl: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: WHITE,
    shadowColor: PRIMARY_DARK,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  counterBadge: {
    position: "absolute",
    top: 14,
    left: 14,
    height: 34,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 17,
    shadowColor: PRIMARY_DARK,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  counterText: { fontSize: 12, fontWeight: "800", color: WHITE },

  /* Bottom sheet */
  bottomSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: "hidden",
    backgroundColor: WHITE,
    shadowColor: PRIMARY_DEEP,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -6 },
    elevation: 8,
  },
  sheetHandleHitArea: {
    height: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetHandle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: STRIKE,
  },
  sheetHeader: {
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: INK,
    letterSpacing: -0.3,
  },
  sheetSubtitle: {
    marginTop: 3,
    fontSize: 12,
    color: MUTED,
    fontWeight: "500",
  },
  radiusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
  },
  radiusText: { fontSize: 11, fontWeight: "800" },

  /* Products */
  productsList: { paddingHorizontal: 14, paddingBottom: 25 },
  productCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 18,
    padding: 9,
    marginBottom: 10,
    shadowColor: PRIMARY_DARK,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  productImageContainer: {
    width: 78,
    height: 78,
    borderRadius: 13,
    overflow: "hidden",
    position: "relative",
    backgroundColor: BLUE_SOFT,
  },
  productImage: { width: "100%", height: "100%" },
  noImage: { flex: 1, alignItems: "center", justifyContent: "center" },
  distanceBadge: {
    position: "absolute",
    left: 5,
    bottom: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  distanceText: { fontSize: 9, fontWeight: "800" },
  productInfo: { flex: 1, marginLeft: 11, marginRight: 6 },
  productName: { fontSize: 14, fontWeight: "800", letterSpacing: -0.2 },
  price: { fontSize: 15, fontWeight: "900", marginTop: 3 },
  metaRow: { flexDirection: "row", gap: 10, marginTop: 6 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 11, fontWeight: "600" },
  openButton: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: BLUE_SOFT,
  },

  /* Loading / empty */
  productsLoading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 30,
  },
  productsLoadingText: { fontSize: 13, fontWeight: "600", color: MUTED },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
    paddingVertical: 20,
  },
  emptyIcon: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    backgroundColor: BLUE_SOFT,
  },
  emptyTitle: { fontSize: 17, fontWeight: "800", color: INK },
  emptySubtitle: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 19,
    color: MUTED,
  },
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 14,
    marginTop: 16,
    backgroundColor: PRIMARY_DARK,
  },
  retryText: { color: WHITE, fontWeight: "800", fontSize: 12 },
});