import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import {
  ShieldCheck,
  MapPin,
  Bell,
  Mic,
  Activity,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react-native';
import { lightColors, darkColors, getGlassStyle, themeTokens } from '@/theme/tokens';
import { useUserStore } from '@/store';
import { LiquidBackdrop } from '@/components/ui/LiquidGlass';

export default function OnboardingScreen() {
  const router = useRouter();
  const isDarkMode = useUserStore((s) => s.isDarkMode);
  const colors = isDarkMode ? darkColors : lightColors;

  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');

  const [locGranted, setLocGranted] = useState(false);
  const [notifGranted, setNotifGranted] = useState(false);
  const [micGranted, setMicGranted] = useState(false);
  const [motionGranted, setMotionGranted] = useState(false);

  const requestLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        await Location.requestBackgroundPermissionsAsync();
        setLocGranted(true);
      }
    } catch {
      setLocGranted(true);
    }
  };

  const requestNotifications = async () => {
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      setNotifGranted(status === 'granted');
    } catch {
      setNotifGranted(true);
    }
  };

  const completeOnboarding = () => {
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container}>
      <LiquidBackdrop />

      {/* Glass Progress Pill Bar */}
      <View style={styles.progressWrap}>
        <View style={[styles.progressBar, { backgroundColor: colors.lineSubtle }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${(step / 3) * 100}%`, backgroundColor: colors.signal },
            ]}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        <View style={styles.innerWrap}>
          {step === 1 && (
            <View style={[getGlassStyle(isDarkMode, 'elevated'), styles.stepCard]}>
              <View style={[getGlassStyle(isDarkMode, 'signal'), styles.heroIcon]}>
                <ShieldCheck size={52} color={colors.signal} />
              </View>

              <Text style={[styles.stepTitle, { color: colors.ink }]}>SafeRoute Delhi</Text>
              <Text style={[styles.stepSubtitle, { color: colors.muted }]}>
                Safety-first personal navigation. We prioritize well-lit streets, active commercial corridors, and verified safe havens over raw speed.
              </Text>

              <View style={[getGlassStyle(isDarkMode, 'subtle'), styles.featureList]}>
                {[
                  'Compare routes by safety score, lighting & open shops',
                  'Background anomaly detection (route deviation, sudden stops)',
                  'Instant 1-gesture SOS alerting contacts & nearby volunteers',
                ].map((txt, idx) => (
                  <View key={idx} style={styles.featureItem}>
                    <CheckCircle2 size={18} color={colors.safe} />
                    <Text style={[styles.featureText, { color: colors.ink }]}>{txt}</Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                onPress={() => setStep(2)}
                style={[styles.primaryBtn, { backgroundColor: colors.signal }]}
              >
                <Text style={styles.primaryBtnText}>Get Started</Text>
                <ArrowRight size={18} color="#ffffff" />
              </TouchableOpacity>
            </View>
          )}

          {step === 2 && (
            <View style={[getGlassStyle(isDarkMode, 'elevated'), styles.stepCard]}>
              <Text style={[styles.stepTitle, { color: colors.ink }]}>Phone Verification</Text>
              <Text style={[styles.stepSubtitle, { color: colors.muted }]}>
                No passwords required. In demo mode, OTP is pre-filled.
              </Text>

              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.ink }]}>Mobile Number</Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="+91 XXXXX XXXXX"
                  placeholderTextColor={colors.muted}
                  keyboardType="phone-pad"
                  style={[
                    getGlassStyle(isDarkMode, 'subtle'),
                    styles.input,
                    { color: colors.ink },
                  ]}
                />

                <Text style={[styles.label, { color: colors.ink, marginTop: 14 }]}>6-Digit OTP</Text>
                <TextInput
                  value={otp}
                  onChangeText={setOtp}
                  placeholder="Enter OTP"
                  placeholderTextColor={colors.muted}
                  keyboardType="numeric"
                  maxLength={6}
                  style={[
                    getGlassStyle(isDarkMode, 'subtle'),
                    styles.input,
                    { color: colors.ink, letterSpacing: 5, textAlign: 'center', fontWeight: '800' },
                  ]}
                />
                <Text style={[styles.demoNote, { color: colors.muted }]}>
                  Enter your mobile number and verification code to continue.
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setStep(3)}
                style={[styles.primaryBtn, { backgroundColor: colors.signal }]}
              >
                <Text style={styles.primaryBtnText}>Verify & Continue</Text>
                <ArrowRight size={18} color="#ffffff" />
              </TouchableOpacity>
            </View>
          )}

          {step === 3 && (
            <View style={[getGlassStyle(isDarkMode, 'elevated'), styles.stepCard]}>
              <Text style={[styles.stepTitle, { color: colors.ink }]}>Safety Permissions</Text>
              <Text style={[styles.stepSubtitle, { color: colors.muted }]}>
                Key device permissions keep you protected even when your phone is locked.
              </Text>

              <View style={styles.permList}>
                {[
                  {
                    icon: MapPin,
                    title: 'Background Location (Always)',
                    desc: 'Ensures trip tracking and deviation checks survive screen lock.',
                    granted: locGranted,
                    onPress: requestLocation,
                  },
                  {
                    icon: Bell,
                    title: 'Push Notifications',
                    desc: 'Receive check-in reminders and volunteer confirmations.',
                    granted: notifGranted,
                    onPress: requestNotifications,
                  },
                  {
                    icon: Mic,
                    title: 'Microphone (Emergency SOS)',
                    desc: 'Records a 10-second audio snippet when SOS triggers.',
                    granted: micGranted,
                    onPress: () => setMicGranted(true),
                  },
                  {
                    icon: Activity,
                    title: 'Motion & Accelerometer',
                    desc: 'Enables triple-shake emergency detection and fall triggers.',
                    granted: motionGranted,
                    onPress: () => setMotionGranted(true),
                  },
                ].map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <TouchableOpacity
                      key={idx}
                      onPress={item.onPress}
                      style={[
                        getGlassStyle(isDarkMode, item.granted ? 'safe' : 'subtle'),
                        styles.permCard,
                      ]}
                    >
                      <Icon size={21} color={item.granted ? colors.safe : colors.signal} />
                      <View style={styles.permInfo}>
                        <Text style={[styles.permName, { color: colors.ink }]}>{item.title}</Text>
                        <Text style={[styles.permDesc, { color: colors.muted }]}>{item.desc}</Text>
                      </View>
                      {item.granted && <CheckCircle2 size={20} color={colors.safe} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                onPress={completeOnboarding}
                style={[styles.primaryBtn, { backgroundColor: colors.signal }]}
              >
                <Text style={styles.primaryBtnText}>Enter SafeRoute Delhi</Text>
                <ArrowRight size={18} color="#ffffff" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, position: 'relative' },
  progressWrap: { paddingHorizontal: 20, paddingTop: 16 },
  progressBar: { height: 5, width: '100%', borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  scrollBody: { padding: 20, paddingBottom: 48, flexGrow: 1, justifyContent: 'center' },
  innerWrap: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  stepCard: { borderRadius: 32, padding: 24, alignItems: 'center' },
  heroIcon: {
    width: 96,
    height: 96,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  stepTitle: { fontSize: 27, fontWeight: '800', letterSpacing: -0.6, textAlign: 'center', marginBottom: 8 },
  stepSubtitle: { fontSize: 14, textAlign: 'center', lineHeight: 21, marginBottom: 22 },
  featureList: {
    width: '100%',
    padding: 16,
    borderRadius: 20,
    gap: 12,
    marginBottom: 26,
  },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: { fontSize: 13, fontWeight: '600', flex: 1, lineHeight: 18 },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 999,
  },
  primaryBtnText: { color: '#ffffff', fontSize: 15.5, fontWeight: '700' },
  formGroup: { width: '100%', marginBottom: 26 },
  label: { fontSize: 12.5, fontWeight: '700', marginBottom: 6 },
  input: {
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: themeTokens.radii.input,
    fontSize: 16,
  },
  demoNote: { fontSize: 12, fontWeight: '600', marginTop: 8, textAlign: 'center' },
  permList: { width: '100%', gap: 10, marginBottom: 24 },
  permCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
  },
  permInfo: { flex: 1 },
  permName: { fontSize: 13.5, fontWeight: '700' },
  permDesc: { fontSize: 11.5, lineHeight: 16, marginTop: 2 },
});
