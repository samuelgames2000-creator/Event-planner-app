import { useEffect, useState } from "react";
import {
  BackHandler,
  ScrollView,
  StatusBar,
  StyleSheet,
} from "react-native";
import {
  ThemedPressable as Pressable,
  ThemedSafeAreaView as SafeAreaView,
  ThemedText as Text,
  ThemedTextInput as TextInput,
  ThemedView as View,
  useAppTheme,
} from "./Theme";
import type { DemoProfile } from "./adminProfiles";

export default function AdminProfilesScreen({
  profiles,
  onSaveProfile,
  onBack,
}: {
  profiles: DemoProfile[];
  onSaveProfile: (profile: DemoProfile) => void;
  onBack: () => void;
}) {
  const { darkMode } = useAppTheme();
  const [selectedId, setSelectedId] = useState(profiles[0]?.id ?? "");
  const [draft, setDraft] = useState<DemoProfile | null>(profiles[0] ?? null);
  const [drafts, setDrafts] = useState<Record<string, DemoProfile>>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onBack();
        return true;
      }
    );

    return () => subscription.remove();
  }, [onBack]);

  function selectProfile(profile: DemoProfile) {
    setSelectedId(profile.id);
    setDraft(drafts[profile.id] ?? { ...profile });
    setMessage("");
  }

  function updateDraft(changes: Partial<DemoProfile>) {
    if (!draft) return;

    const updatedDraft = { ...draft, ...changes };
    setDraft(updatedDraft);
    setDrafts((currentDrafts) => ({
      ...currentDrafts,
      [updatedDraft.id]: updatedDraft,
    }));
    setMessage("");
  }

  function saveProfile() {
    if (!draft?.name.trim()) {
      setMessage("Please enter a name.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      setMessage("Please enter a valid email address.");
      return;
    }

    const savedProfile = {
      ...draft,
      name: draft.name.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
    };
    onSaveProfile(savedProfile);
    setDraft(savedProfile);
    setDrafts((currentDrafts) => ({
      ...currentDrafts,
      [savedProfile.id]: savedProfile,
    }));
    setMessage(`${savedProfile.name}’s sample profile has been updated.`);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle={darkMode ? "light-content" : "dark-content"} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>‹  Settings</Text>
        </Pressable>

        <View style={styles.brandPill}>
          <View style={styles.brandDot} />
          <Text style={styles.brandName}>Gather</Text>
        </View>
        <Text style={styles.eyebrow}>LOCAL TESTING TOOL</Text>
        <Text style={styles.title}>Admin preview</Text>
        <Text style={styles.subtitle}>
          Edit sample profiles without changing the regular app screens.
        </Text>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Sample data only</Text>
          <Text style={styles.noticeText}>
            Saved edits stay in app memory for this session. They are not real
            accounts, aren’t saved after restarting the app, and this preview
            is not protected by admin sign-in.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Choose a sample profile</Text>
        <View style={styles.profileList}>
          {profiles.map((profile) => (
            <Pressable
              key={profile.id}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${profile.name}`}
              accessibilityState={{ selected: selectedId === profile.id }}
              onPress={() => selectProfile(profile)}
              style={[
                styles.profileCard,
                selectedId === profile.id && styles.profileCardSelected,
              ]}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {profile.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() ?? "")
                    .join("")}
                </Text>
              </View>
              <View style={styles.profileCopy}>
                <Text style={styles.profileName}>{profile.name}</Text>
                <Text style={styles.profileEmail}>{profile.email}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </View>

        {draft && (
          <View style={styles.editorCard}>
            <Text style={styles.editorTitle}>Edit sample details</Text>
            <Text style={styles.fieldLabel}>Name</Text>
            <TextInput
              accessibilityLabel="Sample profile name"
              autoCapitalize="words"
              onChangeText={(name) => updateDraft({ name })}
              placeholder="Name"
              style={styles.input}
              value={draft.name}
            />
            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput
              accessibilityLabel="Sample profile email"
              autoCapitalize="none"
              keyboardType="email-address"
              onChangeText={(email) => updateDraft({ email })}
              placeholder="name@example.test"
              style={styles.input}
              value={draft.email}
            />
            <Text style={styles.fieldLabel}>Phone number (optional)</Text>
            <TextInput
              accessibilityLabel="Sample profile phone number"
              keyboardType="phone-pad"
              onChangeText={(phone) => updateDraft({ phone })}
              placeholder="Not set"
              style={styles.input}
              value={draft.phone}
            />
            <Pressable
              accessibilityRole="button"
              onPress={saveProfile}
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.saveButtonText}>Save sample profile</Text>
            </Pressable>
            {!!message && (
              <Text accessibilityLiveRegion="polite" style={styles.message}>
                {message}
              </Text>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#83E0D6",
  },
  content: {
    flexGrow: 1,
    padding: 22,
    paddingVertical: 28,
  },
  backButton: {
    alignSelf: "flex-start",
    minHeight: 42,
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#087E79",
    borderRadius: 22,
    paddingHorizontal: 15,
    marginBottom: 18,
  },
  backButtonText: {
    color: "#087E79",
    fontSize: 14,
    fontWeight: "700",
  },
  brandPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#D5F7F0",
    borderRadius: 24,
    paddingHorizontal: 15,
    paddingVertical: 9,
    marginBottom: 22,
  },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#16B8AA",
  },
  brandName: {
    color: "#087E79",
    fontSize: 16,
    fontWeight: "700",
  },
  eyebrow: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginBottom: 7,
  },
  title: {
    color: "#263D52",
    fontSize: 31,
    fontWeight: "800",
  },
  subtitle: {
    color: "#355965",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 7,
    marginBottom: 18,
  },
  notice: {
    backgroundColor: "#FFF1BD",
    borderRadius: 18,
    padding: 15,
    marginBottom: 22,
  },
  noticeTitle: {
    color: "#856300",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 4,
  },
  noticeText: {
    color: "#5B7184",
    fontSize: 13,
    lineHeight: 19,
  },
  sectionTitle: {
    color: "#263D52",
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 10,
  },
  profileList: {
    gap: 10,
    marginBottom: 18,
  },
  profileCard: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 12,
  },
  profileCardSelected: {
    borderColor: "#087E79",
    borderWidth: 2,
  },
  avatar: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "#D5F7F0",
  },
  avatarText: {
    color: "#087E79",
    fontSize: 14,
    fontWeight: "800",
  },
  profileCopy: {
    flex: 1,
    paddingHorizontal: 12,
  },
  profileName: {
    color: "#263D52",
    fontSize: 15,
    fontWeight: "800",
  },
  profileEmail: {
    color: "#5B7184",
    fontSize: 12,
    marginTop: 3,
  },
  chevron: {
    color: "#C21868",
    fontSize: 27,
  },
  editorCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 18,
    marginBottom: 20,
  },
  editorTitle: {
    color: "#263D52",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 16,
  },
  fieldLabel: {
    color: "#34475A",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 7,
  },
  input: {
    minHeight: 50,
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 15,
    paddingHorizontal: 14,
    color: "#263D52",
    fontSize: 15,
    marginBottom: 15,
  },
  saveButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 17,
    marginTop: 3,
  },
  pressed: {
    opacity: 0.78,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  message: {
    color: "#087E79",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
});
