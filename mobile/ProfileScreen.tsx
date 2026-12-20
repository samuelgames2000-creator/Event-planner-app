import { useState } from "react";
import * as ImagePicker from "expo-image-picker";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
} from "react-native";
import { createMonthDays, dateKey } from "./calendarUtils";
import {
  getAvailabilityForDate,
  type AvailabilityRule,
} from "./availabilityRules";
import type { ScheduleAvailability } from "./ScheduleScreen";
import type { SocialProfile } from "./SocialScreen";
import {
  ThemedPressable as Pressable,
  ThemedSafeAreaView as SafeAreaView,
  ThemedText as Text,
  ThemedTextInput as TextInput,
  ThemedView as View,
  useAppTheme,
} from "./Theme";

type ProfileScreenProps = {
  profile: SocialProfile;
  bio: string;
  photoUri: string | null;
  isOwnProfile: boolean;
  availability: ScheduleAvailability;
  availabilityRules: AvailabilityRule[];
  onBack: () => void;
  onSaveProfile: (profileId: string, bio: string, photoUri: string | null) => void;
};

const weekDays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const availabilityColors = {
  available: "#16B8AA",
  unavailable: "#D91E18",
  tbc: "#F4C842",
  unset: "#E5E7EB",
} as const;
const availabilityLabels = {
  available: "Available",
  unavailable: "Unavailable",
  tbc: "Maybe",
  unset: "Not set",
} as const;

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function ProfileScreen({
  profile,
  bio,
  photoUri,
  isOwnProfile,
  availability,
  availabilityRules,
  onBack,
  onSaveProfile,
}: ProfileScreenProps) {
  const { darkMode } = useAppTheme();
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [isEditing, setIsEditing] = useState(false);
  const [bioDraft, setBioDraft] = useState(bio);
  const [photoDraft, setPhotoDraft] = useState(photoUri);
  const [message, setMessage] = useState("");
  const monthDays = createMonthDays(month);
  const todayKey = dateKey(new Date());

  function changeMonth(amount: number) {
    setMonth(
      (currentMonth) =>
        new Date(
          currentMonth.getFullYear(),
          currentMonth.getMonth() + amount,
          1
        )
    );
  }

  function beginEditing() {
    setBioDraft(bio);
    setPhotoDraft(photoUri);
    setMessage("");
    setIsEditing(true);
  }

  function cancelEditing() {
    setIsEditing(false);
    setMessage("");
  }

  function saveProfile() {
    onSaveProfile(profile.id, bioDraft.trim(), photoDraft);
    setIsEditing(false);
    setMessage("");
  }

  async function choosePhoto() {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setMessage("Allow photo access in your phone settings to add a picture.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setPhotoDraft(result.assets[0].uri);
        setMessage("");
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? `Could not open your photo library: ${error.message}`
          : "Could not open your photo library."
      );
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle={darkMode ? "light-content" : "dark-content"} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboardArea}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            accessibilityRole="button"
            onPress={isEditing ? cancelEditing : onBack}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>
              {isEditing ? "‹  Cancel editing" : "‹  Back"}
            </Text>
          </Pressable>

          <View style={styles.profileHeader}>
            {photoUri ? (
              <Image
                accessibilityLabel={`${profile.name}'s profile picture`}
                source={{ uri: photoUri }}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitials}>
                  {getInitials(profile.name)}
                </Text>
              </View>
            )}
            <Text style={styles.name}>{profile.name}</Text>
            <Text style={styles.email}>{profile.email}</Text>
            {!isEditing && (
              <Text style={styles.bio}>
                {bio || "No bio added yet."}
              </Text>
            )}
            {isOwnProfile && !isEditing && (
              <Pressable
                accessibilityRole="button"
                onPress={beginEditing}
                style={styles.editButton}
              >
                <Text style={styles.editButtonText}>Edit profile</Text>
              </Pressable>
            )}
          </View>

          {isEditing && (
            <View style={styles.editCard}>
              <Text style={styles.sectionTitle}>Edit profile</Text>
              {photoDraft ? (
                <Image
                  accessibilityLabel="Profile picture preview"
                  source={{ uri: photoDraft }}
                  style={styles.editAvatar}
                />
              ) : (
                <View style={styles.editAvatarPlaceholder}>
                  <Text style={styles.avatarInitials}>
                    {getInitials(profile.name)}
                  </Text>
                </View>
              )}
              <View style={styles.photoActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={choosePhoto}
                  style={styles.photoButton}
                >
                  <Text style={styles.photoButtonText}>
                    {photoDraft ? "Change picture" : "Add round picture"}
                  </Text>
                </Pressable>
                {!!photoDraft && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setPhotoDraft(null)}
                    style={styles.removePhotoButton}
                  >
                    <Text style={styles.removePhotoText}>Remove</Text>
                  </Pressable>
                )}
              </View>
              <Text style={styles.fieldLabel}>Bio (optional)</Text>
              <TextInput
                accessibilityLabel="Profile bio"
                maxLength={240}
                multiline
                onChangeText={setBioDraft}
                placeholder="Tell people a little about yourself..."
                placeholderTextColor="#84939F"
                style={styles.bioInput}
                textAlignVertical="top"
                value={bioDraft}
              />
              <Text style={styles.characterCount}>
                {bioDraft.length}/240
              </Text>
              {!!message && (
                <Text accessibilityLiveRegion="polite" style={styles.message}>
                  {message}
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={saveProfile}
                style={styles.saveButton}
              >
                <Text style={styles.saveButtonText}>Save profile</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.calendarCard}>
            <View style={styles.calendarHeading}>
              <View style={styles.calendarHeadingCopy}>
                <Text style={styles.sectionTitle}>Public availability</Text>
                <Text style={styles.calendarHint}>
                  Linked to this profile’s Schedule. View only.
                </Text>
              </View>
              <View style={styles.readOnlyBadge}>
                <Text style={styles.readOnlyText}>VIEW ONLY</Text>
              </View>
            </View>

            <View style={styles.monthNavigation}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                onPress={() => changeMonth(-1)}
                style={styles.monthArrow}
              >
                <Text style={styles.monthArrowText}>‹</Text>
              </Pressable>
              <Text style={styles.monthTitle}>
                {month.toLocaleDateString(undefined, {
                  month: "long",
                  year: "numeric",
                })}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next month"
                onPress={() => changeMonth(1)}
                style={styles.monthArrow}
              >
                <Text style={styles.monthArrowText}>›</Text>
              </Pressable>
            </View>

            <View style={styles.calendarGrid}>
              {weekDays.map((day) => (
                <Text key={day} style={styles.weekDay}>
                  {day}
                </Text>
              ))}
              {monthDays.map((date) => {
                const key = dateKey(date);
                const dayAvailability = getAvailabilityForDate(
                  key,
                  availability,
                  availabilityRules
                );
                const inCurrentMonth = date.getMonth() === month.getMonth();
                return (
                  <View
                    key={key}
                    accessible
                    accessibilityLabel={`${date.toLocaleDateString(
                      undefined,
                      {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                      }
                    )}. Morning ${availabilityLabels[dayAvailability.morning]}; afternoon ${availabilityLabels[dayAvailability.afternoon]}.`}
                    style={[
                      styles.calendarDay,
                      !inCurrentMonth && styles.outsideMonthDay,
                      key === todayKey && styles.todayDay,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        !inCurrentMonth && styles.outsideMonthText,
                        key === todayKey && styles.todayText,
                      ]}
                    >
                      {date.getDate()}
                    </Text>
                    <View style={styles.availabilityBars}>
                      <View
                        style={[
                          styles.availabilityBar,
                          {
                            backgroundColor:
                              availabilityColors[dayAvailability.morning],
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.availabilityBar,
                          {
                            backgroundColor:
                              availabilityColors[dayAvailability.afternoon],
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={styles.legend}>
              {(
                ["available", "unavailable", "tbc", "unset"] as const
              ).map((status) => (
                <View key={status} style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendSwatch,
                      { backgroundColor: availabilityColors[status] },
                    ]}
                  />
                  <Text style={styles.legendText}>
                    {availabilityLabels[status]}
                  </Text>
                </View>
              ))}
            </View>
          </View>
          <Text style={styles.previewNote}>
            Profile details and availability are stored in this preview on this
            device.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF5FA",
  },
  keyboardArea: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingTop: 16,
    paddingBottom: 36,
    gap: 14,
  },
  backButton: {
    alignSelf: "flex-start",
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  backButtonText: {
    color: "#A61B5B",
    fontSize: 14,
    fontWeight: "800",
  },
  profileHeader: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 23,
    padding: 20,
    gap: 6,
  },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: "#E8DDEB",
    marginBottom: 5,
  },
  avatarPlaceholder: {
    width: 104,
    height: 104,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 52,
    backgroundColor: "#D5F7F0",
    marginBottom: 5,
  },
  avatarInitials: {
    color: "#087E79",
    fontSize: 26,
    fontWeight: "900",
  },
  name: {
    color: "#263D52",
    fontSize: 23,
    fontWeight: "900",
    textAlign: "center",
  },
  email: {
    color: "#718294",
    fontSize: 13,
  },
  bio: {
    color: "#34475A",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 5,
  },
  editButton: {
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "#D5F7F0",
    paddingHorizontal: 16,
    marginTop: 7,
  },
  editButtonText: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "900",
  },
  editCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    gap: 11,
  },
  sectionTitle: {
    color: "#263D52",
    fontSize: 18,
    fontWeight: "900",
  },
  editAvatar: {
    width: 92,
    height: 92,
    alignSelf: "center",
    borderRadius: 46,
    backgroundColor: "#E8DDEB",
  },
  editAvatarPlaceholder: {
    width: 92,
    height: 92,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 46,
    backgroundColor: "#D5F7F0",
  },
  photoActions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  photoButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#D5F7F0",
    paddingHorizontal: 13,
  },
  photoButtonText: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "800",
  },
  removePhotoButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#FFF0F6",
    paddingHorizontal: 13,
  },
  removePhotoText: {
    color: "#A61B5B",
    fontSize: 12,
    fontWeight: "800",
  },
  fieldLabel: {
    color: "#34475A",
    fontSize: 12,
    fontWeight: "800",
  },
  bioInput: {
    minHeight: 92,
    borderWidth: 1,
    borderColor: "#E8D9EE",
    borderRadius: 13,
    padding: 11,
    color: "#263D52",
    fontSize: 14,
  },
  characterCount: {
    color: "#84939F",
    fontSize: 11,
    textAlign: "right",
    marginTop: -7,
  },
  message: {
    color: "#A61B5B",
    fontSize: 12,
    lineHeight: 17,
  },
  saveButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "#087E79",
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  calendarCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 21,
    padding: 14,
    gap: 13,
  },
  calendarHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  calendarHeadingCopy: {
    flex: 1,
    gap: 3,
  },
  calendarHint: {
    color: "#718294",
    fontSize: 11,
    lineHeight: 16,
  },
  readOnlyBadge: {
    borderRadius: 10,
    backgroundColor: "#F1FAF8",
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  readOnlyText: {
    color: "#087E79",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  monthNavigation: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  monthArrow: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#F1FAF8",
  },
  monthArrowText: {
    color: "#087E79",
    fontSize: 22,
    fontWeight: "800",
    marginTop: -2,
  },
  monthTitle: {
    color: "#263D52",
    fontSize: 14,
    fontWeight: "900",
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  weekDay: {
    width: "14.2857%",
    color: "#718294",
    fontSize: 10,
    fontWeight: "800",
    textAlign: "center",
    paddingBottom: 5,
  },
  calendarDay: {
    width: "14.2857%",
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 0.5,
    borderColor: "#F0CBE0",
    gap: 4,
  },
  outsideMonthDay: {
    backgroundColor: "#FBF9FC",
  },
  todayDay: {
    borderColor: "#087E79",
    borderWidth: 1,
  },
  dayNumber: {
    color: "#263D52",
    fontSize: 11,
    fontWeight: "700",
  },
  outsideMonthText: {
    color: "#AFC2C9",
  },
  todayText: {
    color: "#087E79",
    fontWeight: "900",
  },
  availabilityBars: {
    flexDirection: "row",
    width: "68%",
    gap: 2,
  },
  availabilityBar: {
    flex: 1,
    height: 4,
    borderRadius: 3,
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 9,
    marginTop: 1,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  legendSwatch: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: "#5B7184",
    fontSize: 10,
  },
  previewNote: {
    color: "#718294",
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
  },
});
