import { useEffect, useState } from "react";
import {
  BackHandler,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
} from "react-native";
import {
  ThemedPressable as Pressable,
  ThemedSafeAreaView as SafeAreaView,
  ThemedText as Text,
  ThemedTextInput as TextInput,
  ThemedView as View,
  useAppTheme,
} from "./Theme";

type SettingsSection = "home" | "profile" | "privacy" | "notifications";

export default function SettingsScreen({
  darkMode,
  onToggleDarkMode,
  onBack,
  onOpenAdmin,
}: {
  darkMode: boolean;
  onToggleDarkMode: (enabled: boolean) => void;
  onBack: () => void;
  onOpenAdmin: () => void;
}) {
  const { darkMode: isDarkTheme } = useAppTheme();
  const [section, setSection] = useState<SettingsSection>("home");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [shareAvailability, setShareAvailability] = useState(true);
  const [discoverable, setDiscoverable] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [eventReminders, setEventReminders] = useState(true);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (section !== "home") {
          setSection("home");
        } else {
          onBack();
        }
        return true;
      }
    );

    return () => subscription.remove();
  }, [onBack, section]);

  function goBack() {
    if (section === "home") {
      onBack();
    } else {
      setSection("home");
    }
  }

  const sectionTitle: Record<SettingsSection, string> = {
    home: "Settings",
    profile: "Profile",
    privacy: "Privacy",
    notifications: "Notifications",
  };

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle={isDarkTheme ? "light-content" : "dark-content"} />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          onPress={goBack}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>
            {section === "home" ? "‹  Home" : "‹  Settings"}
          </Text>
        </Pressable>

        <View style={styles.brandPill}>
          <View style={styles.brandDot} />
          <Text style={styles.brandName}>Gather</Text>
        </View>
        <Text style={styles.eyebrow}>MAKE GATHER YOURS</Text>
        <Text style={styles.title}>{sectionTitle[section]}</Text>
        <Text style={styles.subtitle}>
          {section === "home"
            ? "Choose how Gather looks and works for you."
            : section === "profile"
              ? "Your account details will be managed here."
              : section === "privacy"
                ? "Choose what you share with other people."
                : "Choose how Gather keeps you up to date."}
        </Text>

        {section === "home" && (
          <View style={styles.card}>
            <View style={styles.darkModeRow}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Dark mode</Text>
                <Text style={styles.rowDescription}>
                  Change the appearance across every page.
                </Text>
              </View>
              <Switch
                accessibilityLabel="Dark mode"
                value={darkMode}
                onValueChange={onToggleDarkMode}
                trackColor={{
                  false: darkMode ? "#425862" : "#CBD5E1",
                  true: darkMode ? "#64D9CD" : "#087E79",
                }}
                thumbColor={darkMode ? "#FFFFFF" : "#F8FAFC"}
              />
            </View>

            <View style={styles.divider} />

            <SettingLink
              title="Profile"
              description="Your name and contact details"
              onPress={() => setSection("profile")}
            />
            <SettingLink
              title="Privacy"
              description="Availability and discoverability"
              onPress={() => setSection("privacy")}
            />
            <SettingLink
              title="Notifications"
              description="Push alerts, email, and reminders"
              onPress={() => setSection("notifications")}
            />
            <SettingLink
              title="Admin preview"
              description="Edit local sample profiles for testing"
              onPress={onOpenAdmin}
              last
            />
            <Text style={styles.previewNote}>
              These settings are a preview and aren’t saved yet.
            </Text>
          </View>
        )}

        {section === "profile" && (
          <View style={styles.card}>
            <Text style={styles.fieldLabel}>Name</Text>
            <TextInput
              accessibilityLabel="Profile name"
              autoCapitalize="words"
              onChangeText={setName}
              placeholder="Your name"
              style={styles.input}
              value={name}
            />
            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput
              accessibilityLabel="Profile email"
              autoCapitalize="none"
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder="you@example.com"
              style={styles.input}
              value={email}
            />
            <Text style={styles.fieldLabel}>Phone number</Text>
            <TextInput
              accessibilityLabel="Profile phone number"
              keyboardType="phone-pad"
              onChangeText={setPhone}
              placeholder="Your phone number"
              style={styles.input}
              value={phone}
            />
            <Text style={styles.previewNote}>
              Profile details aren’t connected to an account and won’t be saved.
            </Text>
          </View>
        )}

        {section === "privacy" && (
          <View style={styles.card}>
            <SettingSwitch
              title="Share my availability"
              description="Let friends see the days you mark as free."
              value={shareAvailability}
              onValueChange={setShareAvailability}
              darkMode={darkMode}
            />
            <View style={styles.divider} />
            <SettingSwitch
              title="Allow friend suggestions"
              description="Help friends find you on Gather."
              value={discoverable}
              onValueChange={setDiscoverable}
              darkMode={darkMode}
              last
            />
            <Text style={styles.previewNote}>
              Privacy controls are a preview and aren’t applied to an account.
            </Text>
          </View>
        )}

        {section === "notifications" && (
          <View style={styles.card}>
            <SettingSwitch
              title="Push notifications"
              description="Get event updates on your phone."
              value={pushNotifications}
              onValueChange={setPushNotifications}
              darkMode={darkMode}
            />
            <View style={styles.divider} />
            <SettingSwitch
              title="Email notifications"
              description="Receive event updates by email."
              value={emailNotifications}
              onValueChange={setEmailNotifications}
              darkMode={darkMode}
            />
            <View style={styles.divider} />
            <SettingSwitch
              title="Event reminders"
              description="Get a reminder before an event starts."
              value={eventReminders}
              onValueChange={setEventReminders}
              darkMode={darkMode}
              last
            />
            <Text style={styles.previewNote}>
              Notification settings are a preview; no alerts will be sent.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingLink({
  title,
  description,
  onPress,
  last = false,
}: {
  title: string;
  description: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.settingLink}
    >
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDescription}>{description}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
      {!last && <View style={styles.linkDivider} />}
    </Pressable>
  );
}

function SettingSwitch({
  title,
  description,
  value,
  onValueChange,
  darkMode,
  last = false,
}: {
  title: string;
  description: string;
  value: boolean;
  onValueChange: (enabled: boolean) => void;
  darkMode: boolean;
  last?: boolean;
}) {
  return (
    <>
      <View style={styles.darkModeRow}>
        <View style={styles.rowCopy}>
          <Text style={styles.rowTitle}>{title}</Text>
          <Text style={styles.rowDescription}>{description}</Text>
        </View>
        <Switch
          accessibilityLabel={title}
          value={value}
          onValueChange={onValueChange}
          trackColor={{
            false: darkMode ? "#425862" : "#CBD5E1",
            true: darkMode ? "#64D9CD" : "#087E79",
          }}
          thumbColor={darkMode ? "#FFFFFF" : "#F8FAFC"}
        />
      </View>
      {!last && <View style={styles.divider} />}
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#83E0D6",
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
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
    marginBottom: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 18,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  darkModeRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rowCopy: {
    flex: 1,
  },
  rowTitle: {
    color: "#263D52",
    fontSize: 16,
    fontWeight: "800",
  },
  rowDescription: {
    color: "#5B7184",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  divider: {
    height: 1,
    backgroundColor: "#E8DDEB",
    marginVertical: 12,
  },
  settingLink: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  linkDivider: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "#E8DDEB",
  },
  chevron: {
    color: "#C21868",
    fontSize: 28,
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
    marginBottom: 16,
  },
  previewNote: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 15,
  },
});
