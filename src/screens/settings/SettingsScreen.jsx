// src/screens/settings/SettingsScreen.jsx
import React, { useState } from 'react';
import {
  View, Text, Image, ScrollView, TouchableOpacity, StyleSheet,
  Switch, Share, Linking, Alert, I18nManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import {
  ArrowLeft, Sun, Moon, Globe,
  ShieldCheck, Mail, BookOpen, Share2, ChevronRight, UserRound,
} from 'lucide-react-native';

import { changeAppLanguage } from '../../i18n';
import { useTheme } from '../../context/ThemeContext';
import {
  InstagramIcon, YoutubeIcon, FacebookIcon,
  XIcon, LinkedinIcon, WhatsappIcon,
} from '../../components/BrandIcons';
import { useAuth } from '../../context/AuthContext';
import HowToUseModal from './HowToUseModal';

const APP_NAME = 'Your App';
const APP_VERSION = '1.0.0';
const SHARE_URL = 'https://play.google.com/store/apps/details?id=com.yourapp';
const CONTACT_EMAIL = 'support@yourdomain.com';

const SOCIALS = [
  ['instagram', 'Instagram', InstagramIcon, 'https://instagram.com/yourapp'],
  ['youtube', 'YouTube', YoutubeIcon, 'https://youtube.com/@yourapp'],
  ['facebook', 'Facebook', FacebookIcon, 'https://facebook.com/yourapp'],
  ['twitter', 'X', XIcon, 'https://x.com/yourapp'],
  ['linkedin', 'LinkedIn', LinkedinIcon, 'https://linkedin.com/company/yourapp'],
  ['whatsapp', 'WhatsApp', WhatsappIcon, 'https://wa.me/212600000000'],
];
const LANGUAGES = [['en', 'English'], ['fr', 'Français'], ['ar', 'العربية']];

/* Same palette as HomeScreen */
const LIME = '#CBF705';
const CHARCOAL = '#1C1D1B';
const INK = '#161715';
const LIGHT = { page: '#FFFFFF', card: '#FFFFFF', surface: '#F3F3F1', line: '#ECECE8', text: INK, muted: '#868882' };
const DARK = { page: '#111210', card: '#1C1D1B', surface: '#282A26', line: '#30322D', text: '#F6F7F2', muted: '#A0A29B' };

const flip = { transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] };

function SectionTitle({ title, c }) {
  return (
    <View style={s.sectionRow}>
      <View style={s.rail} />
      <Text style={[s.sectionTitle, { color: c.text }]}>{title}</Text>
    </View>
  );
}

/* Flat row: no card, it sits directly on the page */
function Row({ Icon, title, subtitle, onPress, right, c }) {
  return (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={onPress}
      disabled={!onPress}
      accessible={!!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={s.row}
    >
      <Icon size={22} color={c.text} strokeWidth={2} />
      <View style={s.flex}>
        <Text style={[s.rowTitle, { color: c.text }]}>{title}</Text>
        {!!subtitle && <Text style={[s.small, { color: c.muted }]}>{subtitle}</Text>}
      </View>
      {right || <ChevronRight size={18} color={c.muted} style={flip} />}
    </TouchableOpacity>
  );
}

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation();
  const { isDark, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [howToOpen, setHowToOpen] = useState(false);
  const c = isDark ? DARK : LIGHT;
  const lang = (i18n.language || 'en').split('-')[0];
  const avatar = user?.avatar_url || user?.avatar || user?.photo;
  const userName = user?.name || t('settings.profile.title', 'My profile');
  const goProfile = () => navigation.navigate('Profile');

  const openUrl = async (url) => {
    try {
      await Linking.openURL(url);
    } catch (e) {
      Alert.alert(
        t('settings.errors.linkTitle', 'Something went wrong'),
        t('settings.errors.linkMessage', 'We could not open this link.')
      );
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: t('settings.share.message', {
          defaultValue: 'Check out {{name}}: {{url}}',
          name: APP_NAME,
          url: SHARE_URL,
        }),
      });
    } catch (e) {
      // share sheet unavailable or dismissed
    }
  };

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: c.page }]} edges={['top', 'left', 'right']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
        <View style={s.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('common.back', 'Back')}
          >
            <ArrowLeft size={24} color={c.text} style={flip} />
          </TouchableOpacity>
          <Text style={[s.title, { color: c.text }]}>{t('settings.title', 'Settings')}</Text>
        </View>

        {/* Profile link */}
        <TouchableOpacity activeOpacity={0.8} onPress={goProfile} style={s.profile} accessibilityRole="button">
          <View style={s.avatarBox}>
            <View style={s.avatarBack} />
            <View style={[s.avatarFront, { borderColor: c.page }]}>
              {avatar ? (
                <Image source={{ uri: avatar }} style={s.avatar} />
              ) : (
                <UserRound size={30} color={LIME} />
              )}
            </View>
          </View>
          <View style={s.flex}>
            <Text style={[s.name, { color: c.text }]} numberOfLines={1}>{userName}</Text>
            <View style={s.pill}>
              <Text style={s.pillText}>{t('settings.profile.view', 'View profile')}</Text>
              <ChevronRight size={14} color={INK} strokeWidth={2.8} style={flip} />
            </View>
          </View>
        </TouchableOpacity>

        <SectionTitle c={c} title={t('settings.sections.preferences', 'Preferences')} />
        <Row
          c={c}
          Icon={isDark ? Moon : Sun}
          title={t('settings.darkMode.title', 'Dark Mode')}
          right={
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: '#E3E3DF', true: LIME }}
              thumbColor={isDark ? CHARCOAL : '#FFFFFF'}
              accessibilityLabel={t('settings.darkMode.title', 'Dark Mode')}
            />
          }
        />
        <Row c={c} Icon={Globe} title={t('settings.language.title', 'Language')} right={<View />} />
        <View style={s.languages}>
          {LANGUAGES.map(([code, name]) => {
            const active = lang === code;
            return (
              <TouchableOpacity
                key={code}
                onPress={() => !active && changeAppLanguage(code)}
                style={[s.language, { backgroundColor: active ? LIME : c.surface }]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[s.pillText, { color: active ? INK : c.text }]}>
                  {t(`settings.languages.${code}`, name)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <SectionTitle c={c} title={t('settings.sections.helpInfo', 'Help & information')} />
        <Row c={c} Icon={BookOpen} title={t('settings.howToUse.title', 'How to use')}
          subtitle={t('settings.howToUse.subtitle', 'Quick guide')} onPress={() => setHowToOpen(true)} />
        <Row c={c} Icon={ShieldCheck} title={t('settings.privacy.title', 'Privacy Policy')}
          subtitle={t('settings.privacy.subtitle', 'Your data, your rules')}
          onPress={() => navigation.navigate('PrivacyPolicy')} />
        <Row c={c} Icon={Mail} title={t('settings.contact.title', 'Contact us')}
          subtitle={CONTACT_EMAIL} onPress={() => openUrl(`mailto:${CONTACT_EMAIL}`)} />
        <Row c={c} Icon={Share2} title={t('settings.share.title', 'Share the app with friends')}
          subtitle={t('settings.share.text', 'One tap to send them the download link.')} onPress={handleShare} />

        <SectionTitle c={c} title={t('settings.sections.follow', 'Follow us')} />
        <View style={s.socials}>
          {SOCIALS.map(([key, name, Icon, url]) => (
            <TouchableOpacity
              key={key}
              onPress={() => openUrl(url)}
              style={[s.social, { backgroundColor: c.surface }]}
              accessibilityRole="link"
              accessibilityLabel={t(`settings.social.${key}`, name)}
            >
              <Icon size={21} color={c.text} />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[s.footer, { color: c.muted }]}>
          © {new Date().getFullYear()} {t('settings.appName', APP_NAME)}. {t('settings.footer.rights', 'All rights reserved.')}
          {'\n'}
          {t('settings.footer.version', 'Version')} {APP_VERSION}
        </Text>
      </ScrollView>

      <HowToUseModal visible={howToOpen} onClose={() => setHowToOpen(false)} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 40, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.6 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 28 },
  avatarBox: { width: 80, height: 80 },
  avatarBack: { position: 'absolute', top: 0, end: 0, width: 72, height: 72, borderRadius: 25, backgroundColor: LIME, transform: [{ rotate: '9deg' }] },
  avatarFront: { position: 'absolute', bottom: 0, start: 0, width: 72, height: 72, borderRadius: 25, borderWidth: 2, overflow: 'hidden', backgroundColor: CHARCOAL, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: '100%', height: '100%' },
  name: { fontSize: 21, fontWeight: '800', letterSpacing: -0.5 },
  pill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 8, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, backgroundColor: LIME },
  pillText: { fontSize: 13, fontWeight: '700', color: INK },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 40, marginBottom: 8 },
  rail: { width: 4, height: 20, borderRadius: 2, backgroundColor: LIME },
  sectionTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 58, paddingVertical: 8 },
  rowTitle: { fontSize: 15.5, fontWeight: '700' },
  small: { fontSize: 12.5, marginTop: 2 },
  languages: { flexDirection: 'row', gap: 8, marginStart: 38 },
  language: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  socials: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  social: { width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  footer: { marginTop: 40, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});