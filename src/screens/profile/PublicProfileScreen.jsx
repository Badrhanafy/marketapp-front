import React, {
  useEffect,
  useState,
  useCallback,
  memo,
  useRef,
} from "react";

import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StatusBar,
  Alert,
  Linking,
  Share,
  Image,
  ImageBackground,
  I18nManager,
  Animated,
  LayoutAnimation,
  Platform,
  UIManager,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import {
  ArrowLeft,
  BadgeCheck,
  MapPin,
  Mail,
  Phone,
  MessageCircle,
  Share2,
  UserRound,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  CalendarDays,
  Star,
  Send,
  MessageSquare,
  Sparkles,
  ShieldCheck,
  TrendingUp,
} from "lucide-react-native";

import api from "../../api/client";
import headerBg from "../../../assets/images/headerbg.jpg";

/* Enable LayoutAnimation on Android */
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/* ================================================================
   THEME
================================================================ */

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
const MUTED = "#64748B";
const STRIKE = "#94A3B8";
const BORDER = "rgba(11, 27, 58, 0.08)";

const ONLINE = "#22C55E";
const STAR_COLOR = "#F5A623";

const CTA_GRADIENT = [PRIMARY_DARK, SKY];

const GLASS = "rgba(255,255,255,0.16)";
const GLASS_BORDER = "rgba(255,255,255,0.28)";

const ON_HERO = "#FFFFFF";
const ON_HERO_SOFT = "rgba(255,255,255,0.82)";

const PAGE_PADDING = 20;
const HERO_RADIUS = 36;
const AVATAR = 104;

const PUBLIC_PROFILE_BASE_URL = "http://192.168.8.28:8000/u";

/* ================================================================
   HELPERS
================================================================ */

const formatMemberSince = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
};

const formatReviewDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getInitial = (name) =>
  name?.trim()?.charAt(0)?.toUpperCase() || "U";

const getRatingLabel = (value) => {
  switch (value) {
    case 1: return "Poor";
    case 2: return "Fair";
    case 3: return "Good";
    case 4: return "Very good";
    case 5: return "Excellent";
    default: return "Select your rating";
  }
};

/* ================================================================
   STAR DISPLAY
================================================================ */

const RatingStars = memo(function RatingStars({
  rating = 0,
  size = 17,
  gap = 2,
}) {
  const value = Number(rating) || 0;
  return (
    <View style={[styles.starsRow, { gap }]}>
      {[1, 2, 3, 4, 5].map((number) => (
        <Star
          key={number}
          size={size}
          color={STAR_COLOR}
          fill={number <= Math.round(value) ? STAR_COLOR : "transparent"}
          strokeWidth={2}
        />
      ))}
    </View>
  );
});

/* ================================================================
   CONTACT ROW
================================================================ */

const ContactRow = memo(function ContactRow({
  icon: Icon,
  label,
  value,
  onPress,
  last,
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[styles.infoRow, !last && styles.infoRowDivider]}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
    >
      <View style={styles.infoIcon}>
        <Icon size={19} color={PRIMARY_DARK} strokeWidth={2.4} />
      </View>
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
      <ChevronRight
        size={18}
        color={STRIKE}
        strokeWidth={2.4}
        style={styles.rtlFlip}
      />
    </TouchableOpacity>
  );
});

/* ================================================================
   REVIEW ITEM
================================================================ */

const ReviewItem = memo(function ReviewItem({ item }) {
  const reviewerName = item.rater?.name || "SOUMA member";
  const avatar = item.rater?.avatar_url || item.rater?.avatar || null;

  return (
    <View style={styles.reviewItem}>
      <View style={styles.reviewTop}>
        <View style={styles.reviewerInfo}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.reviewerAvatar} />
          ) : (
            <View style={styles.reviewerAvatarFallback}>
              <Text style={styles.reviewerInitial}>
                {getInitial(reviewerName)}
              </Text>
            </View>
          )}
          <View style={styles.reviewerDetails}>
            <Text style={styles.reviewerName} numberOfLines={1}>
              {reviewerName}
            </Text>
            <Text style={styles.reviewDate}>
              {formatReviewDate(item.created_at)}
            </Text>
          </View>
        </View>
        <View style={styles.reviewRating}>
          <Star size={13} color={STAR_COLOR} fill={STAR_COLOR} />
          <Text style={styles.reviewRatingText}>
            {Number(item.rating).toFixed(1)}
          </Text>
        </View>
      </View>
      {item.review ? (
        <Text style={styles.reviewText}>{item.review}</Text>
      ) : null}
    </View>
  );
});

/* ================================================================
   COLLAPSIBLE RATING PANEL
================================================================ */

const RatingPanel = memo(function RatingPanel({
  averageRating,
  ratingsCount,
  myRating,
  selectedRating,
  setSelectedRating,
  reviewText,
  setReviewText,
  ratingLoading,
  onSubmit,
}) {
  const [expanded, setExpanded] = useState(false);
  const heightAnim = useRef(new Animated.Value(0)).current;
  const [contentHeight, setContentHeight] = useState(0);

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => !prev);
  };

  useEffect(() => {
    Animated.timing(heightAnim, {
      toValue: expanded ? contentHeight || 320 : 0,
      duration: 320,
      useNativeDriver: false,
    }).start();
  }, [expanded, contentHeight, heightAnim]);

  return (
    <View style={styles.ratingPanelWrap}>
      {/* ---- HEADER (the button) ---- */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={toggle}
        style={styles.ratingPanelHeader}
      >
        <View style={styles.ratingPanelHeaderLeft}>
          <LinearGradient
            colors={[STAR_COLOR, "#FFC65C"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.ratingPanelIcon}
          >
            <Star size={18} color={WHITE} fill={WHITE} />
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={styles.ratingPanelTitle}>
              {myRating > 0 ? "Your rating" : "Rate this seller"}
            </Text>
            <View style={styles.ratingPanelSubRow}>
              <RatingStars rating={averageRating} size={12} />
              <Text style={styles.ratingPanelSub}>
                {averageRating.toFixed(1)} · {ratingsCount} review
                {ratingsCount === 1 ? "" : "s"}
              </Text>
            </View>
          </View>
        </View>
        <Animated.View
          style={{
            transform: [
              {
                rotate: heightAnim.interpolate({
                  inputRange: [0, Math.max(contentHeight, 1)],
                  outputRange: ["0deg", "180deg"],
                }),
              },
            ],
          }}
        >
          <ChevronDown size={20} color={PRIMARY_DARK} strokeWidth={2.6} />
        </Animated.View>
      </TouchableOpacity>

      {/* ---- EXPANDABLE INVOICE ---- */}
      <Animated.View style={{ height: heightAnim, overflow: "hidden" }}>
        <View
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h && Math.abs(h - contentHeight) > 2) setContentHeight(h);
          }}
          style={styles.invoiceBody}
        >
          {/* Invoice paper style */}
          <View style={styles.invoicePaper}>
            <View style={styles.invoiceHeaderRow}>
              <Text style={styles.invoiceLabel}>RATING RECEIPT</Text>
              <Text style={styles.invoiceNo}>
                #{String(myRating > 0 ? "UPDATED" : "NEW").padEnd(7, " ")}
              </Text>
            </View>

            <View style={styles.invoiceDivider} />

            <View style={styles.invoiceRow}>
              <Text style={styles.invoiceKey}>Seller average</Text>
              <View style={styles.invoiceValueRow}>
                <Text style={styles.invoiceValue}>
                  {averageRating.toFixed(1)}
                </Text>
                <Text style={styles.invoiceUnit}>/ 5.0</Text>
              </View>
            </View>
            <View style={styles.invoiceRow}>
              <Text style={styles.invoiceKey}>Total reviews</Text>
              <Text style={styles.invoiceValue}>{ratingsCount}</Text>
            </View>
            <View style={styles.invoiceRow}>
              <Text style={styles.invoiceKey}>Your rating</Text>
              <Text style={styles.invoiceValue}>
                {myRating > 0 ? `${myRating}.0` : "—"}
              </Text>
            </View>

            <View style={styles.invoiceDashed} />

            {/* Star selector */}
            <Text style={styles.invoiceSectionLabel}>
              {myRating > 0 ? "Update your score" : "Pick your score"}
            </Text>

            <View style={styles.selectStars}>
              {[1, 2, 3, 4, 5].map((number) => {
                const active = number <= selectedRating;
                return (
                  <TouchableOpacity
                    key={number}
                    activeOpacity={0.7}
                    onPress={() => setSelectedRating(number)}
                    disabled={ratingLoading}
                    style={styles.selectStarButton}
                  >
                    <Star
                      size={34}
                      color={STAR_COLOR}
                      fill={active ? STAR_COLOR : "transparent"}
                      strokeWidth={2}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.selectedRatingLabel}>
              {getRatingLabel(selectedRating)}
            </Text>

            {/* Review input */}
            <TextInput
              value={reviewText}
              onChangeText={setReviewText}
              placeholder="Write your experience (optional)..."
              placeholderTextColor={STRIKE}
              multiline
              maxLength={1000}
              editable={!ratingLoading}
              textAlignVertical="top"
              style={styles.reviewInput}
            />
            <Text style={styles.characterCount}>
              {reviewText.length}/1000
            </Text>

            {/* Submit */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onSubmit}
              disabled={!selectedRating || ratingLoading}
            >
              <LinearGradient
                colors={
                  selectedRating ? CTA_GRADIENT : ["#A5B4FC", "#93C5FD"]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.submitRatingButton,
                  !selectedRating && { opacity: 0.65 },
                ]}
              >
                {ratingLoading ? (
                  <ActivityIndicator color={WHITE} />
                ) : (
                  <>
                    <Send size={17} color={WHITE} strokeWidth={2.4} />
                    <Text style={styles.buttonText}>
                      {myRating > 0 ? "Update rating" : "Submit rating"}
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {myRating > 0 ? (
              <Text style={styles.previousRatingHint}>
                You already rated this seller — you can update anytime.
              </Text>
            ) : null}
          </View>

          {/* Receipt zig-zag bottom (visual flair) */}
          <View style={styles.receiptZigzag} />
        </View>
      </Animated.View>
    </View>
  );
});

/* ================================================================
   SCREEN
================================================================ */

export default function PublicProfileScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const userId = route?.params?.userId;

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);

  const [ratings, setRatings] = useState([]);
  const [ratingsLoading, setRatingsLoading] = useState(true);

  const [selectedRating, setSelectedRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [ratingLoading, setRatingLoading] = useState(false);

  /* ---------------- FETCH PROFILE ---------------- */
  const fetchProfile = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      setProfile(null);
      return;
    }
    try {
      setLoading(true);
      const response = await api.get(`/users/${userId}/public-profile`);
      const user = response.data?.user || response.data;
      setProfile(user);
      setSelectedRating(Number(user?.my_rating) || 0);
    } catch (error) {
      console.log(
        "PUBLIC PROFILE ERROR:",
        error.response?.data || error.message
      );
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  /* ---------------- FETCH RATINGS ---------------- */
  const fetchRatings = useCallback(async () => {
    if (!userId) {
      setRatingsLoading(false);
      return;
    }
    try {
      setRatingsLoading(true);
      const response = await api.get(`/users/${userId}/ratings`);
      const result =
        response.data?.data || response.data?.ratings || [];
      setRatings(Array.isArray(result) ? result : []);
    } catch (error) {
      console.log("RATINGS ERROR:", error.response?.data || error.message);
      setRatings([]);
    } finally {
      setRatingsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchProfile();
    fetchRatings();
  }, [fetchProfile, fetchRatings]);

  /* ---------------- SUBMIT RATING ---------------- */
  const handleSubmitRating = async () => {
    if (!selectedRating) {
      Alert.alert("Rating required", "Please select a star rating first.");
      return;
    }
    if (ratingLoading || !profile?.id) return;

    try {
      setRatingLoading(true);
      const response = await api.post(`/users/${profile.id}/ratings`, {
        rating: selectedRating,
        review: reviewText.trim() || null,
      });
      const result = response.data;

      setProfile((previous) => ({
        ...previous,
        average_rating:
          result?.average_rating ?? previous?.average_rating ?? 0,
        ratings_count:
          result?.ratings_count ?? previous?.ratings_count ?? 0,
        my_rating: selectedRating,
      }));

      setReviewText("");
      await fetchRatings();

      Alert.alert(
        "Rating saved",
        "Thank you for sharing your experience!"
      );
    } catch (error) {
      console.log(
        "SUBMIT RATING ERROR:",
        error.response?.data || error.message
      );
      const message =
        error.response?.data?.message ||
        "Could not submit your rating. Please try again.";
      Alert.alert("Rating failed", message);
    } finally {
      setRatingLoading(false);
    }
  };

  /* ---------------- CONTACT ---------------- */
  const handleCall = async () => {
    if (!profile?.phone) return;
    try {
      await Linking.openURL(`tel:${profile.phone}`);
    } catch {
      Alert.alert("Error", "Unable to open phone application.");
    }
  };

  const handleEmail = async () => {
    if (!profile?.email) return;
    try {
      await Linking.openURL(`mailto:${profile.email}`);
    } catch {
      Alert.alert("Error", "Unable to open email application.");
    }
  };

  /* ---------------- SHARE ---------------- */
  const handleShare = async () => {
    if (!profile?.id) return;
    const link = `${PUBLIC_PROFILE_BASE_URL}/${profile.id}`;
    try {
      await Share.share({
        message: `Check out ${profile.name}'s profile on SOUMA:\n${link}`,
        url: link,
      });
    } catch (error) {
      console.log("SHARE ERROR:", error.message);
    }
  };

  /* ---------------- CHAT ---------------- */
  const handleChat = async () => {
    if (!profile?.id || chatLoading) return;
    try {
      setChatLoading(true);
      const response = await api.post("/conversations", {
        seller_id: profile.id,
      });
      const conversation =
        response.data?.conversation || response.data;
      if (!conversation?.id) throw new Error("Conversation ID not found");

      navigation.navigate("Chat", {
        conversationId: conversation.id,
        conversation,
        otherUser: profile,
      });
    } catch (error) {
      console.log(
        "START CHAT ERROR:",
        error.response?.data || error.message
      );
      Alert.alert(
        "Error",
        error.response?.data?.message || "Could not start conversation."
      );
    } finally {
      setChatLoading(false);
    }
  };

  /* ---------------- LOADING ---------------- */
  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: PAGE_BG }]}>
        <StatusBar barStyle="dark-content" backgroundColor={PAGE_BG} />
        <ActivityIndicator size="large" color={PRIMARY} />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  /* ---------------- NOT FOUND ---------------- */
  if (!profile) {
    return (
      <View style={[styles.center, { backgroundColor: PAGE_BG }]}>
        <StatusBar barStyle="dark-content" backgroundColor={PAGE_BG} />
        <View style={styles.emptyIcon}>
          <UserRound size={38} color={PRIMARY_DARK} strokeWidth={2.2} />
        </View>
        <Text style={styles.errorTitle}>Profile not found</Text>
        <Text style={styles.errorSub}>
          This profile may have been removed, or the connection failed.
        </Text>
        <TouchableOpacity activeOpacity={0.85} onPress={fetchProfile}>
          <LinearGradient
            colors={CTA_GRADIENT}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.retryButton}
          >
            <RefreshCw size={16} color={WHITE} strokeWidth={2.6} />
            <Text style={styles.buttonText}>Try again</Text>
          </LinearGradient>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => navigation.goBack()}
          style={styles.backTextBtn}
        >
          <Text style={styles.backText}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  /* ---------------- DERIVED DATA ---------------- */
  const avatarUri =
    profile.avatar_url || profile.avatar || profile.photo || null;
  const initial = getInitial(profile.name);
  const memberSince = formatMemberSince(profile.created_at);
  const hasContact = !!(profile.email || profile.phone);

  const averageRating = Number(profile.average_rating) || 0;
  const ratingsCount = Number(profile.ratings_count) || 0;
  const myRating = Number(profile.my_rating) || 0;

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        {/* ================= HERO ================= */}
        <View style={styles.header}>
          <ImageBackground
            source={headerBg}
            resizeMode="cover"
            style={[styles.heroPanel, { paddingTop: insets.top + 14 }]}
            imageStyle={styles.heroImageRadius}
          >
            <LinearGradient
              pointerEvents="none"
              colors={[
                "rgba(10,46,158,0.82)",
                "rgba(29,78,216,0.66)",
                "rgba(56,163,255,0.38)",
              ]}
              locations={[0, 0.55, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroWash}
            />
            <LinearGradient
              pointerEvents="none"
              colors={[
                "rgba(6,24,84,0.55)",
                "rgba(6,24,84,0.15)",
                "rgba(6,24,84,0)",
              ]}
              locations={[0, 0.55, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.heroWash}
            />
            <LinearGradient
              pointerEvents="none"
              colors={["rgba(6,24,84,0)", "rgba(6,24,84,0.42)"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.heroBottomFade}
            />

            {/* Top bar */}
            <View style={styles.topBar}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => navigation.goBack()}
                style={styles.roundBtn}
                hitSlop={6}
              >
                <ArrowLeft
                  size={20}
                  color={ON_HERO}
                  strokeWidth={2.5}
                  style={styles.rtlFlip}
                />
              </TouchableOpacity>
              <Text style={styles.topTitle}>Public profile</Text>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={handleShare}
                style={styles.roundBtn}
                hitSlop={6}
              >
                <Share2 size={18} color={ON_HERO} strokeWidth={2.4} />
              </TouchableOpacity>
            </View>

            {/* Identity */}
            <View style={styles.identity}>
              <View style={styles.avatarRing}>
                {avatarUri ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={styles.avatarImg}
                    resizeMode="cover"
                  />
                ) : (
                  <LinearGradient
                    colors={[PRIMARY_DEEP, PRIMARY]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.avatarImg}
                  >
                    <Text style={styles.avatarText}>{initial}</Text>
                  </LinearGradient>
                )}
                <View style={styles.onlineDot} />
              </View>

              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {profile.name || "SOUMA User"}
                </Text>
                {profile.is_verified ? (
                  <BadgeCheck size={22} color={SKY_SOFT} strokeWidth={2.4} />
                ) : null}
              </View>

              <View style={styles.metaChips}>
                <View style={styles.chip}>
                  <View style={styles.chipDot} />
                  <Text style={styles.chipText}>SOUMA member</Text>
                </View>
                {profile.city ? (
                  <View style={styles.chip}>
                    <MapPin size={13} color={ON_HERO} strokeWidth={2.6} />
                    <Text style={styles.chipText} numberOfLines={1}>
                      {profile.city}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Hero rating pill */}
              <View style={styles.heroRating}>
                <RatingStars rating={averageRating} size={17} />
                <Text style={styles.heroRatingText}>
                  {averageRating.toFixed(1)}
                </Text>
                <Text style={styles.heroRatingCount}>
                  ({ratingsCount} reviews)
                </Text>
              </View>
            </View>
          </ImageBackground>

          {/* Floating action card */}
          <View style={styles.actionFloat}>
            <View style={styles.actionCard}>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={chatLoading}
                onPress={handleChat}
                style={styles.chatWrap}
              >
                <LinearGradient
                  colors={CTA_GRADIENT}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.chatButton}
                >
                  {chatLoading ? (
                    <ActivityIndicator color={WHITE} />
                  ) : (
                    <>
                      <MessageCircle
                        size={20}
                        color={WHITE}
                        strokeWidth={2.4}
                      />
                      <Text style={styles.buttonText}>Send message</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
              {profile.phone ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleCall}
                  style={styles.callButton}
                >
                  <Phone size={20} color={PRIMARY_DARK} strokeWidth={2.4} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </View>

        {/* ================= BODY ================= */}
        <View style={styles.body}>
          {/* Member since */}
          {memberSince ? (
            <View style={styles.summaryCard}>
              <View style={styles.infoIcon}>
                <CalendarDays
                  size={19}
                  color={PRIMARY_DARK}
                  strokeWidth={2.4}
                />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Member since</Text>
                <Text style={styles.infoValue}>{memberSince}</Text>
              </View>
            </View>
          ) : null}

          {/* ============ RATINGS SUMMARY (stylished) ============ */}
          <View style={styles.sectionHeader}>
            <View style={styles.sectionBar} />
            <Text style={styles.sectionTitle}>Seller rating</Text>
          </View>

          <LinearGradient
            colors={["#FFFFFF", "#F5F9FF"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.ratingSummaryCard}
          >
            <View style={styles.ratingSummaryLeft}>
              <Text style={styles.averageNumber}>
                {averageRating.toFixed(1)}
              </Text>
              <RatingStars rating={averageRating} size={19} />
              <Text style={styles.ratingCountLabel}>
                {ratingsCount === 1
                  ? "1 rating"
                  : `${ratingsCount} ratings`}
              </Text>
            </View>

            <View style={styles.ratingSummaryDivider} />

            <View style={styles.ratingSummaryRight}>
              <View style={styles.trustIcon}>
                <ShieldCheck
                  size={25}
                  color={PRIMARY}
                  strokeWidth={2.2}
                />
              </View>
              <Text style={styles.trustTitle}>Buyer feedback</Text>
              <Text style={styles.trustSubtitle}>
                Verified ratings from SOUMA members
              </Text>
            </View>
          </LinearGradient>

          {/* ============ COLLAPSIBLE RATING PANEL ============ */}
          <RatingPanel
            averageRating={averageRating}
            ratingsCount={ratingsCount}
            myRating={myRating}
            selectedRating={selectedRating}
            setSelectedRating={setSelectedRating}
            reviewText={reviewText}
            setReviewText={setReviewText}
            ratingLoading={ratingLoading}
            onSubmit={handleSubmitRating}
          />

          {/* ============ REVIEWS LIST ============ */}
          <View style={styles.sectionHeader}>
            <View style={styles.sectionBar} />
            <Text style={styles.sectionTitle}>Customer reviews</Text>
            <View style={styles.reviewCountBadge}>
              <Text style={styles.reviewCountBadgeText}>{ratingsCount}</Text>
            </View>
          </View>

          {ratingsLoading ? (
            <View style={styles.reviewsLoading}>
              <ActivityIndicator size="small" color={PRIMARY} />
              <Text style={styles.reviewsLoadingText}>
                Loading reviews...
              </Text>
            </View>
          ) : ratings.length > 0 ? (
            <View style={styles.reviewsCard}>
              {ratings.map((item, index) => (
                <View key={item.id?.toString() || index}>
                  <ReviewItem item={item} />
                  {index !== ratings.length - 1 ? (
                    <View style={styles.reviewDivider} />
                  ) : null}
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyReviews}>
              <View style={styles.emptyReviewsIcon}>
                <MessageSquare size={26} color={PRIMARY} strokeWidth={2} />
              </View>
              <Text style={styles.emptyReviewsTitle}>No reviews yet</Text>
              <Text style={styles.emptyReviewsText}>
                Be the first to share your experience with this seller.
              </Text>
            </View>
          )}

          {/* ============ CONTACT ============ */}
          <View style={styles.sectionHeader}>
            <View style={styles.sectionBar} />
            <Text style={styles.sectionTitle}>Contact information</Text>
          </View>

          <View style={styles.infoCard}>
            {profile.email ? (
              <ContactRow
                icon={Mail}
                label="Email address"
                value={profile.email}
                onPress={handleEmail}
                last={!profile.phone}
              />
            ) : null}
            {profile.phone ? (
              <ContactRow
                icon={Phone}
                label="Phone number"
                value={profile.phone}
                onPress={handleCall}
                last
              />
            ) : null}
            {!hasContact ? (
              <Text style={styles.emptyInfo}>
                This member has no public contact information. Send a
                message to get in touch.
              </Text>
            ) : null}
          </View>

          {/* Share */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleShare}
            style={styles.shareCard}
          >
            <View style={styles.infoIcon}>
              <Share2 size={18} color={PRIMARY_DARK} strokeWidth={2.4} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.shareTitle}>Share this profile</Text>
              <Text style={styles.shareSub}>
                Send a link to friends or buyers
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={STRIKE}
              strokeWidth={2.4}
              style={styles.rtlFlip}
            />
          </TouchableOpacity>

          <Text style={styles.footer}>
            SOUMA · buy and sell with confidence
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

/* ================================================================
   STYLES
================================================================ */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PAGE_BG },

  rtlFlip: {
    transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }],
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 10,
  },

  loadingText: {
    fontSize: 14,
    fontWeight: "600",
    color: MUTED,
    marginTop: 6,
  },

  emptyIcon: {
    width: 84,
    height: 84,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: BLUE_TINT,
    marginBottom: 6,
  },

  errorTitle: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.4,
    color: INK,
  },

  errorSub: {
    fontSize: 13.5,
    fontWeight: "500",
    lineHeight: 20,
    textAlign: "center",
    color: MUTED,
    marginBottom: 12,
  },

  retryButton: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    paddingHorizontal: 24,
    height: 48,
    borderRadius: 24,
  },

  backTextBtn: { padding: 10 },

  backText: {
    fontSize: 14,
    fontWeight: "800",
    color: PRIMARY_DARK,
  },

  /* HERO */
  header: { zIndex: 10, overflow: "visible" },

  heroPanel: {
    paddingHorizontal: PAGE_PADDING,
    paddingBottom: 66,
    backgroundColor: PRIMARY_DEEP,
    borderBottomLeftRadius: HERO_RADIUS,
    borderBottomRightRadius: HERO_RADIUS,
    overflow: "hidden",
  },

  heroImageRadius: {
    borderBottomLeftRadius: HERO_RADIUS,
    borderBottomRightRadius: HERO_RADIUS,
  },

  heroWash: {
    ...StyleSheet.absoluteFillObject,
    borderBottomLeftRadius: HERO_RADIUS,
    borderBottomRightRadius: HERO_RADIUS,
  },

  heroBottomFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 120,
    borderBottomLeftRadius: HERO_RADIUS,
    borderBottomRightRadius: HERO_RADIUS,
  },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  topTitle: {
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.2,
    color: ON_HERO,
  },

  roundBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
  },

  identity: { alignItems: "center", marginTop: 22 },

  avatarRing: {
    width: AVATAR + 8,
    height: AVATAR + 8,
    borderRadius: (AVATAR + 8) / 2,
    padding: 4,
    backgroundColor: WHITE,
    shadowColor: PRIMARY_DEEP,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 10,
  },

  avatarImg: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: { color: WHITE, fontSize: 42, fontWeight: "900" },

  onlineDot: {
    position: "absolute",
    end: 6,
    bottom: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: ONLINE,
    borderWidth: 3,
    borderColor: WHITE,
  },

  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 16,
    maxWidth: "100%",
  },

  name: {
    flexShrink: 1,
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: -0.8,
    color: ON_HERO,
  },

  metaChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
  },

  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
  },

  chipDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: ONLINE,
  },

  chipText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: ON_HERO_SOFT,
  },

  heroRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 15,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderWidth: 1,
    borderColor: GLASS_BORDER,
  },

  heroRatingText: { color: WHITE, fontSize: 14, fontWeight: "900" },

  heroRatingCount: {
    color: ON_HERO_SOFT,
    fontSize: 11,
    fontWeight: "600",
  },

  starsRow: { flexDirection: "row", alignItems: "center", gap: 2 },

  /* FLOATING ACTION */
  actionFloat: { marginTop: -34, paddingHorizontal: PAGE_PADDING },

  actionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 8,
    borderRadius: 30,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: PRIMARY_DARK,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 8,
  },

  chatWrap: { flex: 1 },

  chatButton: {
    height: 54,
    borderRadius: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  buttonText: { color: WHITE, fontSize: 15, fontWeight: "800" },

  callButton: {
    width: 54,
    height: 54,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: BLUE_SOFT,
    borderWidth: 1,
    borderColor: BLUE_TINT,
  },

  /* BODY */
  body: { paddingHorizontal: PAGE_PADDING, paddingTop: 26 },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 24,
    marginBottom: 12,
  },

  sectionBar: {
    width: 4,
    height: 20,
    borderRadius: 2,
    backgroundColor: PRIMARY,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: INK,
  },

  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    padding: 14,
    borderRadius: 22,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: BORDER,
  },

  infoCard: {
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: BORDER,
  },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 14,
  },

  infoRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },

  infoIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: BLUE_TINT,
  },

  infoContent: { flex: 1 },

  infoLabel: { fontSize: 11.5, fontWeight: "600", color: MUTED },

  infoValue: {
    fontSize: 14.5,
    fontWeight: "700",
    color: INK,
    marginTop: 3,
  },

  emptyInfo: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
    color: MUTED,
    paddingVertical: 16,
  },

  /* RATING SUMMARY (stylished) */
  ratingSummaryCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: PRIMARY_DARK,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },

  ratingSummaryLeft: { flex: 1, alignItems: "center", gap: 7 },

  averageNumber: {
    fontSize: 42,
    fontWeight: "900",
    color: INK,
    letterSpacing: -1.5,
  },

  ratingCountLabel: {
    fontSize: 12,
    color: MUTED,
    fontWeight: "600",
  },

  ratingSummaryDivider: {
    width: 1,
    height: 75,
    backgroundColor: BORDER,
    marginHorizontal: 14,
  },

  ratingSummaryRight: { flex: 1, alignItems: "center", gap: 5 },

  trustIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: BLUE_TINT,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 3,
  },

  trustTitle: { fontSize: 13, fontWeight: "800", color: INK },

  trustSubtitle: {
    fontSize: 10.5,
    color: MUTED,
    textAlign: "center",
  },

  /* ---- COLLAPSIBLE RATING PANEL ---- */
  ratingPanelWrap: {
    marginTop: 15,
    borderRadius: 24,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
    shadowColor: PRIMARY_DARK,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },

  ratingPanelHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 15,
  },

  ratingPanelHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },

  ratingPanelIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  ratingPanelTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: INK,
    letterSpacing: -0.2,
  },

  ratingPanelSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },

  ratingPanelSub: {
    fontSize: 11.5,
    fontWeight: "600",
    color: MUTED,
  },

  /* ---- INVOICE ---- */
  invoiceBody: {
    paddingHorizontal: 14,
    paddingBottom: 16,
  },

  invoicePaper: {
    padding: 16,
    borderRadius: 18,
    backgroundColor: "#FBFDFF",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#D6E4FF",
  },

  invoiceHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  invoiceLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
    color: PRIMARY_DARK,
  },

  invoiceNo: {
    fontSize: 9.5,
    fontWeight: "700",
    letterSpacing: 0.6,
    color: STRIKE,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },

  invoiceDivider: {
    height: 1,
    backgroundColor: "#E1ECFF",
    marginBottom: 10,
  },

  invoiceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 5,
  },

  invoiceKey: {
    fontSize: 12,
    fontWeight: "600",
    color: MUTED,
  },

  invoiceValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 2,
  },

  invoiceValue: {
    fontSize: 14,
    fontWeight: "900",
    color: INK,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },

  invoiceUnit: {
    fontSize: 10,
    fontWeight: "600",
    color: STRIKE,
  },

  invoiceDashed: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderColor: "#D6E4FF",
    marginVertical: 12,
  },

  invoiceSectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: PRIMARY_DARK,
    letterSpacing: 0.3,
    marginBottom: 10,
  },

  selectStars: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginBottom: 6,
  },

  selectStarButton: { padding: 2 },

  selectedRatingLabel: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "800",
    color: PRIMARY_DARK,
    marginBottom: 14,
  },

  reviewInput: {
    minHeight: 92,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D6E4FF",
    backgroundColor: WHITE,
    padding: 12,
    fontSize: 13,
    color: INK,
    lineHeight: 20,
  },

  characterCount: {
    textAlign: "right",
    fontSize: 10,
    color: STRIKE,
    marginTop: 5,
    marginBottom: 12,
  },

  submitRatingButton: {
    height: 47,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  previousRatingHint: {
    textAlign: "center",
    fontSize: 10.5,
    lineHeight: 16,
    color: MUTED,
    marginTop: 10,
  },

  /* Zig-zag receipt bottom */
  receiptZigzag: {
    marginTop: -1,
    height: 10,
    backgroundColor: "transparent",
    borderTopWidth: 0,
  },

  /* REVIEWS */
  reviewCountBadge: {
    marginLeft: "auto",
    minWidth: 25,
    height: 25,
    borderRadius: 13,
    paddingHorizontal: 7,
    backgroundColor: BLUE_TINT,
    alignItems: "center",
    justifyContent: "center",
  },

  reviewCountBadgeText: {
    fontSize: 11,
    fontWeight: "900",
    color: PRIMARY_DARK,
  },

  reviewsCard: {
    paddingHorizontal: 15,
    borderRadius: 22,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: BORDER,
  },

  reviewItem: { paddingVertical: 16 },

  reviewTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },

  reviewerInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },

  reviewerAvatar: {
    width: 39,
    height: 39,
    borderRadius: 14,
    backgroundColor: BLUE_TINT,
  },

  reviewerAvatarFallback: {
    width: 39,
    height: 39,
    borderRadius: 14,
    backgroundColor: BLUE_TINT,
    alignItems: "center",
    justifyContent: "center",
  },

  reviewerInitial: {
    color: PRIMARY_DARK,
    fontSize: 16,
    fontWeight: "900",
  },

  reviewerDetails: { flex: 1 },

  reviewerName: { fontSize: 13, fontWeight: "800", color: INK },

  reviewDate: { fontSize: 10.5, color: MUTED, marginTop: 3 },

  reviewRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFF7E6",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
  },

  reviewRatingText: { color: INK, fontSize: 11, fontWeight: "900" },

  reviewText: {
    color: "#2F4170",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 12,
  },

  reviewDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: BORDER,
  },

  reviewsLoading: {
    minHeight: 100,
    borderRadius: 20,
    backgroundColor: WHITE,
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  reviewsLoadingText: {
    color: MUTED,
    fontSize: 12,
    fontWeight: "600",
  },

  emptyReviews: {
    alignItems: "center",
    padding: 24,
    borderRadius: 22,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: BORDER,
  },

  emptyReviewsIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: BLUE_TINT,
    marginBottom: 12,
  },

  emptyReviewsTitle: { fontSize: 14, fontWeight: "900", color: INK },

  emptyReviewsText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    color: MUTED,
    marginTop: 5,
  },

  /* SHARE */
  shareCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    padding: 14,
    marginTop: 14,
    borderRadius: 22,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: BORDER,
  },

  shareTitle: { fontSize: 14.5, fontWeight: "800", color: INK },

  shareSub: {
    fontSize: 12,
    fontWeight: "500",
    color: MUTED,
    marginTop: 2,
  },

  footer: {
    textAlign: "center",
    marginTop: 28,
    fontSize: 12,
    fontWeight: "600",
    color: STRIKE,
  },
});