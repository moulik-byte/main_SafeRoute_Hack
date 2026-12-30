import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  ShieldCheck,
  UserPlus,
  X,
  MapPin,
  Mail,
  Phone,
} from 'lucide-react-native';
import { lightColors, darkColors, getGlassStyle, themeTokens } from '@/theme/tokens';
import { useUserStore } from '@/store';
import { LiquidBackdrop } from '@/components/ui/LiquidGlass';
import { showAppAlert } from '@/components/ui/AppDialog';

export default function AuthScreen() {
  const router = useRouter();
  const user = useUserStore();
  const isDarkMode = user.isDarkMode;
  const colors = isDarkMode ? darkColors : lightColors;

  const [activeTab, setActiveTab] = useState<'email' | 'phone'>('email');
  const [loading, setLoading] = useState(false);

  const [fullName, setFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');

  const [otpPhone, setOtpPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [googleModalVisible, setGoogleModalVisible] = useState(false);
  const [customGoogleName, setCustomGoogleName] = useState('');
  const [customGoogleEmail, setCustomGoogleEmail] = useState('');

  const handleAccountSubmit = async (payload: { name: string; email: string; phone?: string }) => {
    setLoading(true);
    setGoogleModalVisible(false);
    try {
      const avatarUrl = `https://api.dicebear.com/7.x/initials/png?seed=${encodeURIComponent(
        payload.name || payload.email
      )}`;
      await user.loginWithGoogle({
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        avatarUrl,
      });
      if (payload.phone && payload.phone.trim()) {
        user.updateProfile({ phone: payload.phone.trim() });
      }
      router.replace('/(tabs)');
    } catch {
      showAppAlert('Authorization Error', 'Could not complete sign in. Please try again.', 'danger');
    } finally {
      setLoading(false);
    }
  };

  const handleCustomGoogleSubmit = async () => {
    if (!customGoogleName.trim() || !customGoogleEmail.trim() || !customGoogleEmail.includes('@')) {
      showAppAlert('Required', 'Please enter your full name and a valid email address.', 'danger');
      return;
    }
    await handleAccountSubmit({
      name: customGoogleName,
      email: customGoogleEmail,
    });
  };

  const handleEmailAuthorize = async () => {
    if (!fullName.trim()) {
      showAppAlert('Required', 'Please enter your full name.', 'danger');
      return;
    }
    if (!emailInput.trim() || !emailInput.includes('@')) {
      showAppAlert('Required', 'Please enter a valid email address.', 'danger');
      return;
    }
    await handleAccountSubmit({
      name: fullName,
      email: emailInput,
      phone: phoneInput,
    });
  };

  const handleSendOtp = () => {
    if (!otpPhone.trim() || otpPhone.replace(/\D/g, '').length < 10) {
      showAppAlert('Required', 'Please enter a valid phone number (at least 10 digits).', 'danger');
      return;
    }
    setOtpSent(true);
    showAppAlert(
      'Verification Ready',
      `Enter a verification code to authorize ${otpPhone.trim()} (SMS OTP gateway requires Fast2SMS/Twilio credentials in backend/.env).`,
      'info'
    );
  };

  const handleVerifyPhoneOtp = async () => {
    if (!otp.trim()) {
      showAppAlert('Required', 'Please enter your verification code.', 'danger');
      return;
    }
    setLoading(true);
    try {
      await user.loginWithPhone(otpPhone.trim(), otp.trim());
      router.replace('/(tabs)');
    } catch {
      showAppAlert('Error', 'Verification failed. Please try again.', 'danger');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LiquidBackdrop />

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        <View style={styles.innerWrap}>
          {/* Brand Header */}
          <View style={styles.brandContainer}>
            <View style={[getGlassStyle(isDarkMode, 'safe'), styles.logoShield]}>
              <ShieldCheck size={44} color={colors.safe} />
            </View>
            <Text style={[styles.brandTitle, { color: colors.ink }]}>SafeRoute Delhi</Text>
            <Text style={[styles.brandTagline, { color: colors.muted }]}>
              Safety-first navigation for Delhi NCR
            </Text>
            <View style={[getGlassStyle(isDarkMode, 'signal'), styles.pillBadge]}>
              <MapPin size={12} color={colors.signal} />
              <Text style={[styles.pillBadgeText, { color: colors.signal }]}>
                Verified Safe Corridors & Real-Time SOS
              </Text>
            </View>
          </View>

          {/* Liquid Glass Auth Card */}
          <View style={[getGlassStyle(isDarkMode, 'elevated'), styles.authCard]}>
            <Text style={[styles.authCardTitle, { color: colors.ink }]}>Authorize Your Account</Text>
            <Text style={[styles.authCardSubtitle, { color: colors.muted }]}>
              Add your own details below to authorize your profile. No pre-filled or demo accounts are stored.
            </Text>

            {/* Primary Add Google / Email Authorization Button */}
            <TouchableOpacity
              onPress={() => setGoogleModalVisible(true)}
              style={[getGlassStyle(isDarkMode, 'pill'), styles.googleSignInBtn]}
              accessibilityRole="button"
              accessibilityLabel="Authorize with your Google email"
              disabled={loading}
            >
              <View style={styles.googleGWrapper}>
                <Text style={styles.googleGText}>G</Text>
              </View>
              <Text style={[styles.googleSignInText, { color: colors.ink }]}>
                Add Your Google Account
              </Text>
            </TouchableOpacity>

            <View style={styles.orDivider}>
              <View style={[styles.dividerLine, { backgroundColor: colors.lineSubtle }]} />
              <Text style={[styles.orText, { color: colors.muted }]}>OR AUTHORIZE WITH</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.lineSubtle }]} />
            </View>

            {/* Segmented Control */}
            <View style={[getGlassStyle(isDarkMode, 'subtle'), styles.tabBar]}>
              {(['email', 'phone'] as const).map((tab) => {
                const active = activeTab === tab;
                const label = tab === 'email' ? 'Name & Email' : 'Phone OTP';
                return (
                  <TouchableOpacity
                    key={tab}
                    onPress={() => setActiveTab(tab)}
                    style={[
                      styles.tabBtn,
                      active && getGlassStyle(isDarkMode, 'pill'),
                    ]}
                  >
                    {tab === 'email' ? (
                      <Mail size={13} color={active ? colors.signal : colors.muted} />
                    ) : (
                      <Phone size={13} color={active ? colors.signal : colors.muted} />
                    )}
                    <Text
                      style={[
                        styles.tabText,
                        { color: active ? colors.signal : colors.muted },
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {activeTab === 'email' && (
              <View style={styles.tabContent}>
                <Text style={[styles.inputLabel, { color: colors.ink }]}>Full Name</Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Enter your full name"
                  placeholderTextColor={colors.muted}
                  style={[
                    getGlassStyle(isDarkMode, 'subtle'),
                    styles.input,
                    { color: colors.ink },
                  ]}
                />

                <Text style={[styles.inputLabel, { color: colors.ink }]}>Email Address</Text>
                <TextInput
                  value={emailInput}
                  onChangeText={setEmailInput}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="you@example.com"
                  placeholderTextColor={colors.muted}
                  style={[
                    getGlassStyle(isDarkMode, 'subtle'),
                    styles.input,
                    { color: colors.ink },
                  ]}
                />

                <Text style={[styles.inputLabel, { color: colors.ink }]}>
                  Phone Number (Optional)
                </Text>
                <TextInput
                  value={phoneInput}
                  onChangeText={setPhoneInput}
                  keyboardType="phone-pad"
                  placeholder="+91 XXXXX XXXXX"
                  placeholderTextColor={colors.muted}
                  style={[
                    getGlassStyle(isDarkMode, 'subtle'),
                    styles.input,
                    { color: colors.ink },
                  ]}
                />

                <TouchableOpacity
                  onPress={handleEmailAuthorize}
                  style={[styles.actionSubmitBtn, { backgroundColor: colors.signal }]}
                  disabled={loading}
                >
                  <UserPlus size={15} color="#ffffff" />
                  <Text style={styles.actionSubmitText}>
                    {loading ? 'Authorizing...' : 'Authorize Account'}
                  </Text>
                </TouchableOpacity>

                <Text style={[styles.helperNote, { color: colors.muted }]}>
                  Note: Google OAuth is NOT required to send SOS emails. Saving your details and trusted contacts&apos; email/phone lets the backend send alerts via SMTP or an email/SMS API key.
                </Text>
              </View>
            )}

            {activeTab === 'phone' && (
              <View style={styles.tabContent}>
                <Text style={[styles.inputLabel, { color: colors.ink }]}>Mobile Number</Text>
                <TextInput
                  value={otpPhone}
                  onChangeText={setOtpPhone}
                  keyboardType="phone-pad"
                  placeholder="+91 XXXXX XXXXX"
                  placeholderTextColor={colors.muted}
                  style={[
                    getGlassStyle(isDarkMode, 'subtle'),
                    styles.input,
                    { color: colors.ink },
                  ]}
                />

                {!otpSent ? (
                  <TouchableOpacity
                    onPress={handleSendOtp}
                    style={[styles.actionSubmitBtn, { backgroundColor: colors.signal }]}
                  >
                    <Text style={styles.actionSubmitText}>Send Verification Code</Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    <Text style={[styles.inputLabel, { color: colors.ink, marginTop: 6 }]}>
                      6-Digit Verification Code
                    </Text>
                    <TextInput
                      value={otp}
                      onChangeText={setOtp}
                      keyboardType="numeric"
                      maxLength={6}
                      placeholder="••••••"
                      placeholderTextColor={colors.muted}
                      style={[
                        getGlassStyle(isDarkMode, 'subtle'),
                        styles.input,
                        {
                          color: colors.ink,
                          letterSpacing: 5,
                          textAlign: 'center',
                          fontWeight: '800',
                        },
                      ]}
                    />
                    <TouchableOpacity
                      onPress={handleVerifyPhoneOtp}
                      style={[styles.actionSubmitBtn, { backgroundColor: colors.signal }]}
                      disabled={loading}
                    >
                      <Text style={styles.actionSubmitText}>
                        {loading ? 'Verifying...' : 'Verify & Authorize'}
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            )}
          </View>

          <TouchableOpacity
            onPress={() => router.replace('/(tabs)')}
            style={styles.skipBtn}
          >
            <Text style={[styles.skipBtnText, { color: colors.muted }]}>
              Continue without signing in →
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Add Your Own Google Account Modal (No Pre-Seeded Fake Accounts) */}
      <Modal visible={googleModalVisible} transparent={true} animationType="slide">
        <View
          style={[
            styles.modalBackdrop,
            Platform.OS === 'web'
              ? ({ backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' } as any)
              : null,
          ]}
        >
          <View style={[getGlassStyle(isDarkMode, 'elevated'), styles.googleModalBox]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                <View style={styles.googleGWrapperSmall}>
                  <Text style={styles.googleGTextSmall}>G</Text>
                </View>
                <Text style={[styles.googleModalBrand, { color: colors.ink }]}>
                  Authorize Your Account
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setGoogleModalVisible(false)}
                style={[getGlassStyle(isDarkMode, 'pill'), styles.closeModalBtn]}
              >
                <X size={16} color={colors.ink} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.googleModalInstruction, { color: colors.muted }]}>
              Enter your own name and Gmail address to link your{' '}
              <Text style={{ fontWeight: '700', color: colors.ink }}>SafeRoute Delhi</Text> profile.
            </Text>

            <View style={styles.customGoogleForm}>
              <Text style={[styles.inputLabel, { color: colors.ink }]}>Full Name</Text>
              <TextInput
                value={customGoogleName}
                onChangeText={setCustomGoogleName}
                placeholder="Your full name"
                placeholderTextColor={colors.muted}
                style={[
                  getGlassStyle(isDarkMode, 'subtle'),
                  styles.googleModalInput,
                  { color: colors.ink },
                ]}
              />

              <Text style={[styles.inputLabel, { color: colors.ink }]}>Gmail / Email Address</Text>
              <TextInput
                value={customGoogleEmail}
                onChangeText={setCustomGoogleEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="you@gmail.com"
                placeholderTextColor={colors.muted}
                style={[
                  getGlassStyle(isDarkMode, 'subtle'),
                  styles.googleModalInput,
                  { color: colors.ink },
                ]}
              />

              <TouchableOpacity
                onPress={handleCustomGoogleSubmit}
                style={[styles.googleModalSubmitBtn, { backgroundColor: colors.signal }]}
                disabled={loading}
              >
                <Text style={styles.googleModalSubmitText}>
                  {loading ? 'Authorizing...' : 'Authorize & Continue'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.googlePrivacyNotice, { color: colors.muted }]}>
              Only accounts you enter here are added. For real OAuth verification in production, configure Google OAuth Client IDs in your app settings.
            </Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, position: 'relative' },
  scrollBody: { padding: 20, paddingBottom: 48, flexGrow: 1, justifyContent: 'center' },
  innerWrap: { width: '100%', maxWidth: 460, alignSelf: 'center' },
  brandContainer: { alignItems: 'center', marginTop: 12, marginBottom: 22 },
  logoShield: {
    width: 84,
    height: 84,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  brandTitle: { fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  brandTagline: { fontSize: 14, marginTop: 4, fontWeight: '500' },
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 12,
  },
  pillBadgeText: { fontSize: 11.5, fontWeight: '700' },
  authCard: {
    padding: 22,
    borderRadius: 28,
    marginBottom: 14,
  },
  authCardTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  authCardSubtitle: { fontSize: 12.5, marginTop: 4, marginBottom: 18, lineHeight: 18 },
  googleSignInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  googleGWrapper: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  googleGText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#4285F4',
  },
  googleSignInText: {
    fontSize: 15,
    fontWeight: '700',
  },
  orDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
    gap: 10,
  },
  dividerLine: { flex: 1, height: 1 },
  orText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    marginBottom: 16,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: { fontSize: 12, fontWeight: '700' },
  tabContent: { marginTop: 2 },
  inputLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: themeTokens.radii.input,
    fontSize: 14,
    marginBottom: 12,
  },
  actionSubmitBtn: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  actionSubmitText: { color: '#ffffff', fontSize: 14.5, fontWeight: '700' },
  helperNote: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 12,
    textAlign: 'center',
  },
  skipBtn: { alignItems: 'center', paddingVertical: 10 },
  skipBtnText: { fontSize: 13, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 9, 20, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  googleModalBox: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 30,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  closeModalBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleGWrapperSmall: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  googleGTextSmall: { fontSize: 15, fontWeight: '900', color: '#4285F4' },
  googleModalBrand: { fontSize: 16.5, fontWeight: '800' },
  googleModalInstruction: { fontSize: 13, marginBottom: 16, lineHeight: 18 },
  customGoogleForm: {
    marginBottom: 12,
  },
  googleModalInput: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    fontSize: 13.5,
    marginBottom: 12,
  },
  googleModalSubmitBtn: {
    paddingVertical: 12,
    borderRadius: 999,
    alignItems: 'center',
    marginTop: 4,
  },
  googleModalSubmitText: { color: '#ffffff', fontSize: 13.5, fontWeight: '700' },
  googlePrivacyNotice: { fontSize: 10.5, lineHeight: 15, textAlign: 'center' },
});
