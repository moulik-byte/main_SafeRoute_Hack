import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  Keyboard,
  useWindowDimensions,
} from 'react-native';
import {
  Moon,
  Footprints,
  Car,
  MapPin,
  Compass,
  ArrowRight,
  ArrowUpDown,
  Locate,
  LocateFixed,
  X,
  Maximize2,
  Minimize2,
  StopCircle,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { SafeMapView } from '@/components/Map/SafeMapView';
import { RouteCard } from '@/components/ui/RouteCard';
import { BreakdownSheet } from '@/components/ui/BreakdownSheet';
import { TripHUD } from '@/components/ui/TripHUD';
import { SOSButton } from '@/components/ui/SOSButton';
import { SimulatorBar } from '@/components/ui/SimulatorBar';
import { LiquidBackdrop } from '@/components/ui/LiquidGlass';
import { useShakeDetection } from '@/hooks/useShakeDetection';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { lightColors, darkColors, getGlassStyle, themeTokens } from '@/theme/tokens';
import { useTripStore, useUserStore } from '@/store';
import { api, RouteAlternative, RouteCommunityWarning } from '@/services/api';
import { searchLocalPlaces, DELHI_NCR_PLACES, PlaceSuggestion } from '@/data/delhiPlaces';
import { strings } from '@/i18n/strings';

export default function MapScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const isDarkMode = useUserStore((s) => s.isDarkMode);
  const lang = useUserStore((s) => s.language);
  const t = strings[lang] || strings.en;
  const colors = isDarkMode ? darkColors : lightColors;

  const status = useTripStore((s) => s.status);
  const origin = useTripStore((s) => s.origin);
  const destination = useTripStore((s) => s.destination);
  const travelMode = useTripStore((s) => s.travelMode);
  const isNightPreview = useTripStore((s) => s.isNightPreview);
  const routes = useTripStore((s) => s.routes);
  const selectedRoute = useTripStore((s) => s.selectedRoute);
  const currentLocation = useTripStore((s) => s.currentLocation);
  const currentSpeed = useTripStore((s) => s.currentSpeed);

  const setOrigin = useTripStore((s) => s.setOrigin);
  const setDestination = useTripStore((s) => s.setDestination);
  const swapOriginAndDestination = useTripStore((s) => s.swapOriginAndDestination);
  const setTravelMode = useTripStore((s) => s.setTravelMode);
  const toggleNightPreview = useTripStore((s) => s.toggleNightPreview);
  const setRoutes = useTripStore((s) => s.setRoutes);
  const selectRoute = useTripStore((s) => s.selectRoute);
  const startTrip = useTripStore((s) => s.startTrip);
  const endTrip = useTripStore((s) => s.endTrip);

  const {
    isLocating,
    isGpsTracking,
    setOriginToGps,
    toggleTracking,
  } = useLocationTracking();

  const [originInput, setOriginInput] = useState(origin.name);
  const [destInput, setDestInput] = useState(destination.name);
  const [activeField, setActiveField] = useState<'origin' | 'destination' | null>(null);
  const [searchResults, setSearchResults] = useState<PlaceSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [breakdownRoute, setBreakdownRoute] = useState<RouteAlternative | null>(null);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [isSheetExpanded, setIsSheetExpanded] = useState(false);
  const [communityWarnings, setCommunityWarnings] = useState<RouteCommunityWarning[]>([]);
  const [warningsExpanded, setWarningsExpanded] = useState(false);
  const debounceRef = useRef<any>(null);
  const searchSeqRef = useRef(0);
  const routeCheckSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  useShakeDetection();

  useEffect(() => {
    setOriginInput(origin.name);
  }, [origin.name]);

  useEffect(() => {
    setDestInput(destination.name);
  }, [destination.name]);

  useEffect(() => {
    fetchRoutes(origin, destination, travelMode, isNightPreview);
  }, [travelMode, isNightPreview]);

  const fetchRoutes = async (
    orig: { lat: number; lng: number; name?: string },
    dest: { lat: number; lng: number; name?: string },
    mode: string,
    night: boolean
  ) => {
    const reqId = ++routeCheckSeqRef.current;
    setIsSearching(true);
    try {
      // Automatically check community reports in parallel with route planning
      const [plan, warnings] = await Promise.all([
        api.planRoutes(orig, dest, mode, night),
        api.checkRouteCommunityReports({
          originLat: orig.lat,
          originLng: orig.lng,
          destLat: dest.lat,
          destLng: dest.lng,
          originName: orig.name || origin.name,
          destName: dest.name || destination.name,
        }),
      ]);
      if (reqId === routeCheckSeqRef.current) {
        setRoutes(plan);
        setCommunityWarnings(warnings);
        if (warnings.length === 0) {
          setWarningsExpanded(false);
        }
      }
    } finally {
      if (reqId === routeCheckSeqRef.current) {
        setIsSearching(false);
      }
    }
  };

  const handleFocusField = (field: 'origin' | 'destination') => {
    setActiveField(field);
    const currentText = field === 'origin' ? originInput : destInput;
    const localHits = searchLocalPlaces(currentText, 7);
    setSearchResults(localHits.length > 0 ? localHits : DELHI_NCR_PLACES.slice(0, 7));
  };

  const handleTextChange = (text: string, field: 'origin' | 'destination') => {
    if (field === 'origin') {
      setOriginInput(text);
    } else {
      setDestInput(text);
    }
    setActiveField(field);

    const instantHits = searchLocalPlaces(text, 7);
    setSearchResults(instantHits.length > 0 ? instantHits : DELHI_NCR_PLACES.slice(0, 6));

    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = text.trim();
    if (trimmed.length < 2) {
      setIsSearching(false);
      return;
    }

    const reqId = ++searchSeqRef.current;
    setIsSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const results = await api.geocodeSearch(trimmed);
        if (reqId === searchSeqRef.current && results && results.length > 0) {
          setSearchResults(results);
        }
      } finally {
        if (reqId === searchSeqRef.current) {
          setIsSearching(false);
        }
      }
    }, 260);
  };

  const handleSearchSubmit = async (field: 'origin' | 'destination') => {
    Keyboard.dismiss();
    const query = field === 'origin' ? originInput : destInput;
    if (!query.trim()) return;

    setIsSearching(true);
    const results = await api.geocodeSearch(query);
    setIsSearching(false);

    if (results.length > 0) {
      handleSelectPlace(results[0], field);
    }
  };

  const handleSelectPlace = (
    place: { name: string; lat: number; lng: number },
    fieldOverride?: 'origin' | 'destination'
  ) => {
    Keyboard.dismiss();
    const targetField = fieldOverride || activeField;

    if (targetField === 'origin') {
      const nextOrig = { name: place.name, lat: place.lat, lng: place.lng };
      setOrigin(nextOrig);
      setOriginInput(place.name);
      fetchRoutes(nextOrig, destination, travelMode, isNightPreview);
    } else {
      const nextDest = { name: place.name, lat: place.lat, lng: place.lng };
      setDestination(nextDest);
      setDestInput(place.name);
      fetchRoutes(origin, nextDest, travelMode, isNightPreview);
    }

    setActiveField(null);
    setSearchResults([]);
  };

  const handleUseGpsAsOrigin = async () => {
    Keyboard.dismiss();
    setActiveField(null);
    setSearchResults([]);

    const loc = await setOriginToGps();
    if (loc) {
      setOriginInput(loc.name);
      fetchRoutes({ name: loc.name, lat: loc.lat, lng: loc.lng }, destination, travelMode, isNightPreview);
    }
  };

  const handleSwap = () => {
    Keyboard.dismiss();
    setActiveField(null);
    setSearchResults([]);

    const oldOrigin = origin;
    const oldDest = destination;
    swapOriginAndDestination();

    setOriginInput(oldDest.name);
    setDestInput(oldOrigin.name);

    fetchRoutes(oldDest, oldOrigin, travelMode, isNightPreview);
  };

  const handleSelectPreset = (name: string, lat: number, lng: number) => {
    Keyboard.dismiss();
    if (activeField === 'origin') {
      const nextOrig = { name, lat, lng };
      setOrigin(nextOrig);
      setOriginInput(name);
      fetchRoutes(nextOrig, destination, travelMode, isNightPreview);
    } else {
      const nextDest = { name, lat, lng };
      setDestination(nextDest);
      setDestInput(name);
      fetchRoutes(origin, nextDest, travelMode, isNightPreview);
    }
    setActiveField(null);
    setSearchResults([]);
  };

  const isTripActive = status === 'ACTIVE';
  const durationMin = selectedRoute ? Math.ceil(selectedRoute.duration_s / 60) : 0;
  const distanceKm = selectedRoute ? (selectedRoute.distance_m / 1000).toFixed(1) : '0.0';

  const renderControlsSection = () =>
    isTripActive ? (
      <View style={[getGlassStyle(isDarkMode, 'subtle'), styles.navHeaderCard]}>
        <View style={styles.navHeaderRow}>
          <View style={[getGlassStyle(isDarkMode, 'signal'), styles.navModeIconBox]}>
            {travelMode === 'walking' ? (
              <Footprints size={17} color={colors.signal} />
            ) : (
              <Car size={17} color={colors.signal} />
            )}
          </View>

          <View style={styles.navHeaderTextCol}>
            <View style={styles.navLiveBadgeRow}>
              <View style={[styles.liveDotPill, { backgroundColor: colors.signal }]} />
              <Text style={[styles.navLiveText, { color: colors.signal }]}>
                {isGpsTracking ? 'LIVE GPS NAVIGATION' : 'ACTIVE SAFE ROUTE'}
              </Text>
              <View style={[styles.navSpeedBadge, { backgroundColor: colors.surfaceSubtle }]}>
                <Text style={[styles.navSpeedText, { color: colors.ink }]}>
                  {(currentSpeed * 3.6).toFixed(1)} km/h
                </Text>
              </View>
            </View>
            <Text style={[styles.navDestTitle, { color: colors.ink }]} numberOfLines={1}>
              → {destination.name}
            </Text>
            <Text style={[styles.navOriginSub, { color: colors.muted }]} numberOfLines={1}>
              From {origin.name}
            </Text>
          </View>

          {!isWide && (
            <TouchableOpacity
              onPress={() => setHudCollapsed(!hudCollapsed)}
              style={[getGlassStyle(isDarkMode, 'pill'), styles.collapseBtn]}
              accessibilityRole="button"
              accessibilityLabel="Toggle navigation map view"
            >
              {hudCollapsed ? (
                <Maximize2 size={15} color={colors.ink} />
              ) : (
                <Minimize2 size={15} color={colors.ink} />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    ) : (
      <>
        <View style={styles.brandMiniRow}>
          <View style={styles.brandMiniLeft}>
            <View style={[getGlassStyle(isDarkMode, 'safe'), styles.miniShield]}>
              <ShieldCheck size={14} color={colors.safe} />
            </View>
            <Text style={[styles.brandMiniTitle, { color: colors.ink }]}>SafeRoute</Text>
            <Text style={[styles.brandMiniCity, { color: colors.muted }]}>Delhi NCR</Text>
          </View>
          {isSearching && <ActivityIndicator size="small" color={colors.signal} />}
        </View>

        <View style={[getGlassStyle(isDarkMode, 'subtle'), styles.routeCardContainer]}>
          <View style={styles.inputRow}>
            <View style={[styles.inputIconCircle, { backgroundColor: colors.safeSubtle }]}>
              <Compass size={14} color={colors.safe} />
            </View>
            <TextInput
              value={originInput}
              onChangeText={(text) => handleTextChange(text, 'origin')}
              onFocus={() => handleFocusField('origin')}
              onSubmitEditing={() => handleSearchSubmit('origin')}
              placeholder={t.origin_placeholder || 'Start location / GPS...'}
              placeholderTextColor={colors.muted}
              style={[styles.routeInput, { color: colors.ink }]}
              returnKeyType="search"
              selectTextOnFocus
              accessibilityLabel="Choose where you want to start"
            />
            <TouchableOpacity
              onPress={handleUseGpsAsOrigin}
              style={[styles.gpsActionBtn, isLocating && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel="Use device GPS location as starting point"
            >
              {isLocating ? (
                <ActivityIndicator size="small" color={colors.signal} />
              ) : (
                <Locate size={16} color={colors.signal} />
              )}
            </TouchableOpacity>
            {originInput.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setOriginInput('');
                  setActiveField('origin');
                  setSearchResults(DELHI_NCR_PLACES.slice(0, 7));
                }}
                style={styles.clearBtn}
              >
                <X size={13} color={colors.muted} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.swapDividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: colors.lineSubtle }]} />
            <TouchableOpacity
              onPress={handleSwap}
              style={[getGlassStyle(isDarkMode, 'pill'), styles.swapBtn]}
              accessibilityRole="button"
              accessibilityLabel={t.swap_locations || 'Swap start and destination'}
            >
              <ArrowUpDown size={13} color={colors.ink} />
            </TouchableOpacity>
          </View>

          <View style={styles.inputRow}>
            <View style={[styles.inputIconCircle, { backgroundColor: colors.dangerSubtle }]}>
              <MapPin size={14} color={colors.danger} />
            </View>
            <TextInput
              value={destInput}
              onChangeText={(text) => handleTextChange(text, 'destination')}
              onFocus={() => handleFocusField('destination')}
              onSubmitEditing={() => handleSearchSubmit('destination')}
              placeholder={t.destination_placeholder || 'Where to (Destination)...'}
              placeholderTextColor={colors.muted}
              style={[styles.routeInput, { color: colors.ink }]}
              returnKeyType="search"
              selectTextOnFocus
              accessibilityLabel="Choose destination"
            />
            {destInput.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setDestInput('');
                  setActiveField('destination');
                  setSearchResults(DELHI_NCR_PLACES.slice(0, 7));
                }}
                style={styles.clearBtn}
              >
                <X size={13} color={colors.muted} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {activeField !== null && (
          <View style={[getGlassStyle(isDarkMode, 'elevated'), styles.autocompleteSheet]}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
              style={{ maxHeight: isWide ? 260 : 220 }}
            >
              {activeField === 'origin' && (
                <TouchableOpacity
                  onPress={handleUseGpsAsOrigin}
                  style={[styles.suggestionItem, { borderBottomColor: colors.lineSubtle }]}
                >
                  <View style={[styles.suggIconBox, { backgroundColor: colors.signalSubtle }]}>
                    {isLocating ? (
                      <ActivityIndicator size="small" color={colors.signal} />
                    ) : (
                      <Locate size={15} color={colors.signal} />
                    )}
                  </View>
                  <View style={styles.suggTextBox}>
                    <Text style={[styles.suggTitle, { color: colors.signal, fontWeight: '700' }]}>
                      {t.use_current_location || 'Use Current Location (GPS)'}
                    </Text>
                    <Text style={[styles.suggSub, { color: colors.muted }]}>
                      Track live GPS coordinates directly
                    </Text>
                  </View>
                </TouchableOpacity>
              )}

              {searchResults.map((item, idx) => (
                <TouchableOpacity
                  key={`sugg-${item.name}-${idx}`}
                  onPress={() => handleSelectPlace(item)}
                  style={[styles.suggestionItem, { borderBottomColor: colors.lineSubtle }]}
                >
                  <View style={[styles.suggIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                    <MapPin size={14} color={activeField === 'origin' ? colors.safe : colors.danger} />
                  </View>
                  <View style={styles.suggTextBox}>
                    <Text style={[styles.suggTitle, { color: colors.ink }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.suggSub, { color: colors.muted }]} numberOfLines={1}>
                      {item.subtitle || item.type || 'Delhi NCR Landmark'}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              onPress={() => {
                setActiveField(null);
                setSearchResults([]);
                Keyboard.dismiss();
              }}
              style={[styles.closeSuggestionsBtn, { borderTopWidth: 1, borderTopColor: colors.lineSubtle }]}
            >
              <Text style={[styles.closeSuggestionsText, { color: colors.muted }]}>Close suggestions</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.quickToggleRow}>
          <View style={[getGlassStyle(isDarkMode, 'subtle'), styles.modeGroup]}>
            <TouchableOpacity
              onPress={() => setTravelMode('walking')}
              style={[
                styles.modeBtn,
                travelMode === 'walking' && { backgroundColor: colors.signal },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Walking mode"
            >
              <Footprints size={13} color={travelMode === 'walking' ? '#ffffff' : colors.muted} />
              <Text
                style={[
                  styles.modeBtnText,
                  { color: travelMode === 'walking' ? '#ffffff' : colors.muted },
                ]}
              >
                {t.walking}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setTravelMode('driving')}
              style={[
                styles.modeBtn,
                travelMode === 'driving' && { backgroundColor: colors.signal },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Driving mode"
            >
              <Car size={13} color={travelMode === 'driving' ? '#ffffff' : colors.muted} />
              <Text
                style={[
                  styles.modeBtnText,
                  { color: travelMode === 'driving' ? '#ffffff' : colors.muted },
                ]}
              >
                {t.driving}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={toggleTracking}
            style={[
              getGlassStyle(isDarkMode, isGpsTracking ? 'safe' : 'subtle'),
              styles.pillToggleBtn,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Toggle live GPS tracking"
          >
            {isGpsTracking ? (
              <LocateFixed size={13} color={colors.safe} />
            ) : (
              <Locate size={13} color={colors.muted} />
            )}
            <Text
              style={[
                styles.pillToggleText,
                { color: isGpsTracking ? colors.safe : colors.muted },
              ]}
            >
              {isGpsTracking ? 'GPS Live' : 'GPS'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={toggleNightPreview}
            style={[
              getGlassStyle(isDarkMode, isNightPreview ? 'caution' : 'subtle'),
              styles.pillToggleBtn,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Toggle night safety preview"
          >
            <Moon size={13} color={isNightPreview ? colors.caution : colors.muted} />
            <Text
              style={[
                styles.pillToggleText,
                { color: isNightPreview ? colors.caution : colors.muted },
              ]}
            >
              {t.night_preview}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetsRow}>
          <TouchableOpacity
            onPress={handleUseGpsAsOrigin}
            style={[getGlassStyle(isDarkMode, 'signal'), styles.presetChip]}
          >
            <Locate size={12} color={colors.signal} />
            <Text style={[styles.presetChipText, { color: colors.signal }]}>Current GPS</Text>
          </TouchableOpacity>

          {[
            { label: 'India Gate', name: 'India Gate, Rajpath', lat: 28.6129, lng: 77.2295 },
            { label: 'Connaught Place', name: 'Connaught Place, Central Delhi', lat: 28.6328, lng: 77.2197 },
            { label: 'Hauz Khas', name: 'Hauz Khas Village', lat: 28.5535, lng: 77.1945 },
            { label: 'Saket', name: 'Saket Select CITYWALK', lat: 28.5285, lng: 77.2185 },
            { label: 'AIIMS', name: 'AIIMS New Delhi', lat: 28.5672, lng: 77.2100 },
          ].map((p) => (
            <TouchableOpacity
              key={p.label}
              onPress={() => handleSelectPreset(p.name, p.lat, p.lng)}
              style={[getGlassStyle(isDarkMode, 'subtle'), styles.presetChip]}
            >
              <MapPin size={12} color={colors.signal} />
              <Text style={[styles.presetChipText, { color: colors.ink }]}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {communityWarnings.length > 0 && (
          <View style={[getGlassStyle(isDarkMode, 'danger'), styles.communityWarnBanner]}>
            <TouchableOpacity
              onPress={() => setWarningsExpanded(!warningsExpanded)}
              style={styles.communityWarnHeader}
              accessibilityRole="button"
              accessibilityLabel="Toggle community safety warnings for this route"
            >
              <AlertTriangle size={16} color={colors.danger} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.communityWarnTitle, { color: colors.danger }]}>
                  Community Warning ({communityWarnings.length}{' '}
                  {communityWarnings.length === 1 ? 'report' : 'reports'} on this route)
                </Text>
                <Text style={[styles.communityWarnSub, { color: colors.ink }]} numberOfLines={warningsExpanded ? 0 : 2}>
                  {communityWarnings[0].address_label || 'Reported area'}:{' '}
                  {communityWarnings[0].description} ({communityWarnings[0].match_reason})
                </Text>
              </View>
              <Text style={[styles.communityWarnToggle, { color: colors.danger }]}>
                {warningsExpanded ? 'Hide' : 'Details'}
              </Text>
            </TouchableOpacity>

            {warningsExpanded && (
              <View style={[styles.communityWarnList, { borderTopColor: colors.lineSubtle }]}>
                {communityWarnings.map((w) => (
                  <View key={w.id} style={styles.communityWarnItem}>
                    <Text style={[styles.communityWarnItemTitle, { color: colors.danger }]}>
                      {w.category.replace('_', ' ').toUpperCase()} • Severity {w.severity}/3 • {w.confirmations_count} confirmed
                    </Text>
                    <Text style={[styles.communityWarnItemText, { color: colors.ink }]}>
                      {w.address_label || 'Reported location'} — {w.description}
                    </Text>
                    <Text style={[styles.communityWarnItemReason, { color: colors.muted }]}>
                      {w.match_reason}
                    </Text>
                  </View>
                ))}
                <TouchableOpacity
                  onPress={() => router.push('/(tabs)/safety' as any)}
                  style={[getGlassStyle(isDarkMode, 'pill'), styles.communityViewBtn]}
                >
                  <Text style={[styles.communityViewBtnText, { color: colors.signal }]}>
                    Open Community Reports →
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </>
    );

  const renderMapPane = () => (
    <View style={[styles.mapContainer, isWide && styles.mapContainerWide]}>
      <SafeMapView
        origin={origin}
        destination={destination}
        selectedRoute={selectedRoute}
        routes={routes}
        currentLocation={currentLocation}
        isGpsTracking={isGpsTracking}
        isLocating={isLocating}
        onLocateMe={toggleTracking}
      />

      <View style={styles.simulatorWrapper}>
        <SimulatorBar />
      </View>

      <SOSButton size={62} />
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <LiquidBackdrop />

      {isWide ? (
        /* DESKTOP SPLIT LAYOUT: Extreme-left pickup + routes sidebar | Full right side map only */
        <View style={styles.desktopSplit}>
          <View style={[getGlassStyle(isDarkMode, 'elevated'), styles.leftSidebar]}>
            {/* Top pickup / destination section */}
            <View style={styles.sidebarTop}>{renderControlsSection()}</View>

            <View style={[styles.sidebarDivider, { backgroundColor: colors.lineSubtle }]} />

            {/* Routes displayed directly below the pickup UI */}
            <View style={styles.sidebarRoutesWrap}>
              {isTripActive ? (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: 92 }}
                >
                  <TripHUD />
                </ScrollView>
              ) : (
                <>
                  <View style={styles.sheetHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.sheetTitle, { color: colors.ink }]}>
                        {t.plan_route || 'Safe Routes'}
                      </Text>
                      <Text style={[styles.sheetSubtitle, { color: colors.muted }]}>
                        {isSearching
                          ? 'Calculating safest paths...'
                          : `${routes.length} routes evaluated`}
                      </Text>
                    </View>

                    {selectedRoute && (
                      <TouchableOpacity
                        onPress={startTrip}
                        style={[styles.startTripBtn, { backgroundColor: colors.signal }]}
                        accessibilityRole="button"
                        accessibilityLabel="Start safe journey"
                      >
                        <Text style={styles.startTripText}>{t.start_trip}</Text>
                        <ArrowRight size={15} color="#ffffff" />
                      </TouchableOpacity>
                    )}
                  </View>

                  <ScrollView
                    style={{ flex: 1 }}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 92 }}
                  >
                    {routes.length === 0 && !isSearching ? (
                      <View style={[getGlassStyle(isDarkMode, 'subtle'), styles.emptyRoutesCard]}>
                        <Text style={[styles.emptyRoutesTitle, { color: colors.ink }]}>
                          Choose Start & Destination
                        </Text>
                        <Text style={[styles.emptyRoutesSub, { color: colors.muted }]}>
                          Pick locations above to compare safe lit routes in Delhi NCR.
                        </Text>
                      </View>
                    ) : (
                      routes.map((route) => (
                        <RouteCard
                          key={route.id}
                          route={route}
                          isSelected={selectedRoute?.id === route.id}
                          onSelect={() => selectRoute(route)}
                          onOpenDetails={() => setBreakdownRoute(route)}
                        />
                      ))
                    )}
                  </ScrollView>
                </>
              )}
            </View>
          </View>

          {/* Right side: Map ONLY */}
          {renderMapPane()}
        </View>
      ) : (
        /* MOBILE STACKED LAYOUT */
        <>
          <View style={[getGlassStyle(isDarkMode, 'elevated'), styles.topControls]}>
            {renderControlsSection()}
          </View>

          {renderMapPane()}

          <View style={[getGlassStyle(isDarkMode, 'elevated'), styles.bottomSheet]}>
            <View style={[styles.grabber, { backgroundColor: colors.lineSubtle }]} />

            {isTripActive ? (
              hudCollapsed ? (
                <View style={styles.collapsedHudRow}>
                  <View style={styles.collapsedInfoCol}>
                    <Text style={[styles.collapsedTitle, { color: colors.ink }]} numberOfLines={1}>
                      {destination.name}
                    </Text>
                    <Text style={[styles.collapsedSub, { color: colors.muted }]}>
                      {distanceKm} km • ~{durationMin} min left • Score {selectedRoute?.safety_score}/100
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={() => endTrip()}
                    style={[getGlassStyle(isDarkMode, 'danger'), styles.miniEndBtn]}
                    accessibilityRole="button"
                    accessibilityLabel="End journey"
                  >
                    <StopCircle size={13} color={colors.danger} />
                    <Text style={[styles.miniEndText, { color: colors.danger }]}>End</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setHudCollapsed(false)}
                    style={[getGlassStyle(isDarkMode, 'pill'), styles.miniExpandBtn]}
                    accessibilityRole="button"
                    accessibilityLabel="Show full metrics"
                  >
                    <Maximize2 size={14} color={colors.ink} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TripHUD />
              )
            ) : !isSheetExpanded ? (
              <View style={styles.compactDockRow}>
                <TouchableOpacity
                  onPress={() => setIsSheetExpanded(true)}
                  style={styles.compactRouteMeta}
                  accessibilityRole="button"
                  accessibilityLabel="Expand route alternatives"
                >
                  <Text style={[styles.sheetTitle, { color: colors.ink }]} numberOfLines={1}>
                    {selectedRoute?.title || 'Safest Route'} ({selectedRoute?.safety_score ?? 88}/100)
                  </Text>
                  <Text style={[styles.sheetSubtitle, { color: colors.muted }]}>
                    {routes.length} routes • {durationMin} min • {distanceKm} km • Tap to compare ▴
                  </Text>
                </TouchableOpacity>

                {selectedRoute && (
                  <TouchableOpacity
                    onPress={startTrip}
                    style={[styles.startTripBtn, { backgroundColor: colors.signal }]}
                    accessibilityRole="button"
                    accessibilityLabel="Start safe journey"
                  >
                    <Text style={styles.startTripText}>{t.start_trip}</Text>
                    <ArrowRight size={15} color="#ffffff" />
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View>
                <View style={styles.sheetHeader}>
                  <View>
                    <Text style={[styles.sheetTitle, { color: colors.ink }]}>{t.plan_route}</Text>
                    <Text style={[styles.sheetSubtitle, { color: colors.muted }]}>
                      {routes.length} routes evaluated in Delhi NCR
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setIsSheetExpanded(false)}
                      style={[getGlassStyle(isDarkMode, 'pill'), styles.collapseSheetPill]}
                    >
                      <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700' }}>
                        Hide ▾
                      </Text>
                    </TouchableOpacity>

                    {selectedRoute && (
                      <TouchableOpacity
                        onPress={startTrip}
                        style={[styles.startTripBtn, { backgroundColor: colors.signal }]}
                        accessibilityRole="button"
                        accessibilityLabel="Start safe journey"
                      >
                        <Text style={styles.startTripText}>{t.start_trip}</Text>
                        <ArrowRight size={15} color="#ffffff" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <ScrollView style={styles.routesScroll} showsVerticalScrollIndicator={false}>
                  {routes.map((route) => (
                    <RouteCard
                      key={route.id}
                      route={route}
                      isSelected={selectedRoute?.id === route.id}
                      onSelect={() => selectRoute(route)}
                      onOpenDetails={() => setBreakdownRoute(route)}
                    />
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </>
      )}

      <BreakdownSheet
        route={breakdownRoute}
        visible={breakdownRoute !== null}
        onClose={() => setBreakdownRoute(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    position: 'relative',
  },
  // Desktop split layout
  desktopSplit: {
    flex: 1,
    flexDirection: 'row',
    padding: 12,
    gap: 12,
  },
  leftSidebar: {
    width: 390,
    maxWidth: '40%',
    borderRadius: 28,
    padding: 14,
    zIndex: 50,
    display: 'flex',
    flexDirection: 'column',
  },
  sidebarTop: {
    zIndex: 60,
  },
  sidebarDivider: {
    height: 1,
    marginVertical: 12,
  },
  sidebarRoutesWrap: {
    flex: 1,
    minHeight: 0,
  },
  emptyRoutesCard: {
    padding: 18,
    borderRadius: 18,
    alignItems: 'center',
  },
  emptyRoutesTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  emptyRoutesSub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  // Mobile top dock
  topControls: {
    marginTop: 10,
    marginHorizontal: 12,
    paddingTop: 10,
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderRadius: 26,
    zIndex: 50,
  },
  brandMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  brandMiniLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  miniShield: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMiniTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  brandMiniCity: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  navHeaderCard: {
    borderRadius: 18,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  navHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  navModeIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navHeaderTextCol: {
    flex: 1,
  },
  navLiveBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  liveDotPill: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  navLiveText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  navSpeedBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 999,
    marginLeft: 2,
  },
  navSpeedText: {
    fontSize: 10,
    fontWeight: '700',
  },
  navDestTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  navOriginSub: {
    fontSize: 11,
    marginTop: 1,
  },
  collapseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeCardContainer: {
    borderRadius: 18,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    gap: 8,
  },
  inputIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    paddingVertical: 0,
  },
  gpsActionBtn: {
    padding: 6,
    borderRadius: 10,
  },
  clearBtn: {
    padding: 4,
    borderRadius: 8,
  },
  swapDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: -2,
    paddingRight: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    marginLeft: 34,
  },
  swapBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  autocompleteSheet: {
    marginTop: 8,
    borderRadius: 18,
    maxHeight: 290,
    overflow: 'hidden',
    zIndex: 999,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  suggIconBox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggTextBox: {
    flex: 1,
  },
  suggTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  suggSub: {
    fontSize: 11,
    marginTop: 1,
  },
  closeSuggestionsBtn: {
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeSuggestionsText: {
    fontSize: 12,
    fontWeight: '600',
  },
  quickToggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 9,
    gap: 6,
  },
  modeGroup: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 3,
    gap: 2,
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  modeBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  pillToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pillToggleText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 9,
    paddingBottom: 2,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5.5,
    borderRadius: 999,
  },
  presetChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 8,
    borderRadius: 28,
    overflow: 'hidden',
  },
  mapContainerWide: {
    marginHorizontal: 0,
    marginTop: 0,
    marginBottom: 0,
    borderRadius: 28,
  },
  simulatorWrapper: {
    position: 'absolute',
    top: 10,
    left: 6,
    right: 6,
    zIndex: 600,
  },
  bottomSheet: {
    marginHorizontal: 12,
    marginBottom: 92,
    borderRadius: themeTokens.radii.sheet,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    maxHeight: 270,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  collapsedHudRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 10,
  },
  collapsedInfoCol: {
    flex: 1,
  },
  collapsedTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  collapsedSub: {
    fontSize: 11,
    marginTop: 2,
  },
  miniEndBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  miniEndText: {
    fontSize: 12,
    fontWeight: '700',
  },
  miniExpandBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  sheetTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sheetSubtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  startTripBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  startTripText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
  },
  routesScroll: {
    maxHeight: 175,
  },
  compactDockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  compactRouteMeta: {
    flex: 1,
  },
  collapseSheetPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  communityWarnBanner: {
    marginTop: 9,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  communityWarnHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  communityWarnTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  communityWarnSub: {
    fontSize: 11.5,
    lineHeight: 15,
    marginTop: 2,
  },
  communityWarnToggle: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  communityWarnList: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    gap: 8,
  },
  communityWarnItem: {
    gap: 2,
  },
  communityWarnItemTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  communityWarnItemText: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  communityWarnItemReason: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  communityViewBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginTop: 2,
  },
  communityViewBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
