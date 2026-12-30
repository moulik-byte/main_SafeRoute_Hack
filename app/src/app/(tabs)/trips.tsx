import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, SafeAreaView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Navigation, Clock, MessageSquare, Trash2, CheckCircle2 } from 'lucide-react-native';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { TripHUD } from '@/components/ui/TripHUD';
import { LiquidBackdrop } from '@/components/ui/LiquidGlass';
import { showAppConfirm } from '@/components/ui/AppDialog';
import { lightColors, darkColors, getGlassStyle, themeTokens } from '@/theme/tokens';
import { useTripStore, useUserStore } from '@/store';
import { appStorage, StoredPastTrip } from '@/services/storage';
import { api } from '@/services/api';

export default function TripsScreen() {
  const router = useRouter();
  const isDarkMode = useUserStore((s) => s.isDarkMode);
  const colors = isDarkMode ? darkColors : lightColors;
  const status = useTripStore((s) => s.status);
  const isTripActive = status === 'ACTIVE';

  const [trips, setTrips] = useState<StoredPastTrip[]>([]);

  useEffect(() => {
    loadTrips();
  }, [status]);

  const loadTrips = async () => {
    const loaded = await appStorage.loadPastTrips();
    setTrips(Array.isArray(loaded) ? loaded : []);
  };

  const handleDeleteTrip = (id: string, destination: string) => {
    showAppConfirm({
      title: 'Delete Trip Record',
      message: `Delete past trip to "${destination}"? This cannot be undone.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'danger',
      onConfirm: async () => {
        await appStorage.deletePastTrip(id);
        setTrips((prev) => prev.filter((t) => t.id !== id));
        if (!id.startsWith('trip-')) {
          api.deleteTrip(id).catch(() => {});
        }
      },
    });
  };

  const handleClearAllTrips = () => {
    showAppConfirm({
      title: 'Clear All Trip Records',
      message: 'Delete all past trips stored on this device?',
      confirmText: 'Clear All',
      cancelText: 'Cancel',
      variant: 'danger',
      onConfirm: async () => {
        const ids = trips.map((t) => t.id);
        await appStorage.clearPastTrips();
        setTrips([]);
        for (const id of ids) {
          if (!id.startsWith('trip-')) {
            api.deleteTrip(id).catch(() => {});
          }
        }
      },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <LiquidBackdrop />

      <View style={[getGlassStyle(isDarkMode, 'elevated'), styles.header]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.ink }]}>My Trips</Text>
          <Text style={[styles.headerSub, { color: colors.muted }]}>Safe journey history & telemetry</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push('/sent-messages')}
          style={[getGlassStyle(isDarkMode, 'pill'), styles.messageLogBtn]}
          accessibilityLabel="View sent alert messages log"
        >
          <MessageSquare size={15} color={colors.signal} />
          <Text style={[styles.messageLogText, { color: colors.signal }]}>Sent Alerts</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        <View style={styles.contentMax}>
          {isTripActive && (
            <View style={styles.section}>
              <Text style={[styles.sectionHeading, { color: colors.signal }]}>
                Active Journey in Progress
              </Text>
              <TripHUD />
            </View>
          )}

          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionHeading, { color: colors.muted, marginBottom: 0 }]}>
                Completed Trips ({trips.length})
              </Text>
              {trips.length > 0 && (
                <TouchableOpacity
                  onPress={handleClearAllTrips}
                  style={[getGlassStyle(isDarkMode, 'danger'), styles.clearAllBtn]}
                >
                  <Trash2 size={12} color={colors.danger} />
                  <Text style={[styles.clearAllText, { color: colors.danger }]}>Clear All</Text>
                </TouchableOpacity>
              )}
            </View>

            {trips.length === 0 ? (
              <View style={[getGlassStyle(isDarkMode, 'card'), styles.emptyBox]}>
                <Navigation size={34} color={colors.muted} />
                <Text style={[styles.emptyTitle, { color: colors.ink }]}>No Past Trips Stored</Text>
                <Text style={[styles.emptySub, { color: colors.muted }]}>
                  Completed journeys will be saved here automatically so you can review or delete individual records anytime.
                </Text>
              </View>
            ) : (
              trips.map((trip) => (
                <View key={trip.id} style={[getGlassStyle(isDarkMode, 'card'), styles.tripCard]}>
                  <View style={styles.cardHeader}>
                    <View style={styles.destMeta}>
                      <Text style={[styles.tripDate, { color: colors.muted }]}>{trip.date}</Text>
                      <Text style={[styles.tripDest, { color: colors.ink }]}>{trip.destination}</Text>
                      <Text style={[styles.tripOrigin, { color: colors.muted }]}>From {trip.origin}</Text>
                    </View>
                    <View style={styles.scoreAndDeleteCol}>
                      <ScoreRing score={trip.safetyScore} size={46} strokeWidth={4} />
                      <TouchableOpacity
                        onPress={() => handleDeleteTrip(trip.id, trip.destination)}
                        style={[getGlassStyle(isDarkMode, 'danger'), styles.deleteTripBtn]}
                        accessibilityLabel="Delete trip record"
                      >
                        <Trash2 size={12} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={[styles.divider, { backgroundColor: colors.lineSubtle }]} />

                  <View style={styles.cardMetrics}>
                    <View style={[styles.metricPill, { backgroundColor: colors.surfaceSubtle }]}>
                      <Clock size={13} color={colors.muted} />
                      <Text style={[styles.metricText, { color: colors.ink }]}>{trip.durationMin} min</Text>
                    </View>
                    <View style={[styles.metricPill, { backgroundColor: colors.surfaceSubtle }]}>
                      <Navigation size={13} color={colors.muted} />
                      <Text style={[styles.metricText, { color: colors.ink }]}>{trip.distanceKm} km</Text>
                    </View>
                    <View style={[styles.metricPill, { backgroundColor: colors.safeSubtle }]}>
                      <CheckCircle2 size={13} color={colors.safe} />
                      <Text style={[styles.metricText, { color: colors.safe }]}>Arrived Safely</Text>
                    </View>
                  </View>

                  {trip.summary ? (
                    <Text style={[styles.summaryText, { color: colors.muted }]}>{trip.summary}</Text>
                  ) : null}
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, position: 'relative' },
  header: {
    marginTop: 10,
    marginHorizontal: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 26,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 20,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  headerSub: { fontSize: 12, marginTop: 1 },
  messageLogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  messageLogText: { fontSize: 12.5, fontWeight: '700' },
  scrollBody: { padding: 16, paddingBottom: 112 },
  contentMax: { width: '100%', maxWidth: 680, alignSelf: 'center' },
  section: { marginBottom: 22 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionHeading: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 10,
    marginLeft: 4,
    textTransform: 'uppercase',
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  clearAllText: { fontSize: 11.5, fontWeight: '700' },
  tripCard: {
    borderRadius: themeTokens.radii.card,
    padding: 17,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  destMeta: { flex: 1 },
  tripDate: { fontSize: 11.5, fontWeight: '600', marginBottom: 2 },
  tripDest: { fontSize: 16.5, fontWeight: '800', letterSpacing: -0.3 },
  tripOrigin: { fontSize: 12.5, marginTop: 2 },
  scoreAndDeleteCol: { alignItems: 'center', gap: 8 },
  deleteTripBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { height: 1, marginVertical: 12 },
  cardMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  metricPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  metricText: { fontSize: 12, fontWeight: '700' },
  summaryText: { fontSize: 12.5, lineHeight: 18 },
  emptyBox: {
    borderRadius: themeTokens.radii.card,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 12 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 18, maxWidth: 340 },
  restoreDemoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    marginTop: 16,
  },
  restoreDemoText: { fontSize: 12.5, fontWeight: '700' },
});
