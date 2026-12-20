import { useState } from "react";
import {
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
} from "react-native";
import {
  ThemedPressable as Pressable,
  ThemedSafeAreaView as SafeAreaView,
  ThemedText as Text,
  ThemedView as View,
  useAppTheme,
} from "./Theme";

export type AppSection = "social" | "settings" | "events";
export type HomeDestination = AppSection | "schedule";

export type AppNotification = {
  id: string;
  eventId?: string;
  eventChatId?: string;
  availabilityRequestId?: string;
  destination?: HomeDestination;
  icon: string;
  title: string;
  description: string;
  time: string;
  tint: string;
  iconColor: string;
};

export const initialPreviewNotifications: AppNotification[] = [
  {
    id: "availability",
    destination: "schedule",
    icon: "◷",
    title: "Availability requested",
    description: "Jamie wants your availability for the cabin weekend.",
    time: "Just now",
    tint: "#D5F7F0",
    iconColor: "#087E79",
  },
  {
    id: "event",
    eventId: "sample-invite-movie-night",
    icon: "★",
    title: "You’re invited",
    description: "Alex invited you to Movie Night.",
    time: "Yesterday",
    tint: "#E9DFFF",
    iconColor: "#7046A3",
  },
  {
    id: "reminder",
    destination: "schedule",
    icon: "!",
    title: "A quick reminder",
    description: "Update your availability for this weekend.",
    time: "Monday",
    tint: "#FFF1BD",
    iconColor: "#856300",
  },
];

type HomeScreenProps = {
  onOpenProfile: (profileId: string) => void;
  onOpenSection: (section: HomeDestination) => void;
  onOpenNotification: (notification: AppNotification) => void;
  notifications: AppNotification[];
  currentProfile: { id: string; name: string; email: string };
  profiles: { id: string; name: string; email: string }[];
  onSelectProfile: (profileId: string) => void;
};

const homeOptions: {
  section: HomeDestination;
  icon: string;
  title: string;
  description: string;
  tint: string;
  iconColor: string;
}[] = [
  {
    section: "schedule",
    icon: "31",
    title: "Schedule",
    description: "Share when you’re free and find a day that works.",
    tint: "#D5F7F0",
    iconColor: "#087E79",
  },
  {
    section: "social",
    icon: "♡",
    title: "Social",
    description: "Connect with friends and make plans together.",
    tint: "#FFE1EF",
    iconColor: "#C21868",
  },
  {
    section: "events",
    icon: "★",
    title: "Events",
    description: "Explore event ideas and organise plans.",
    tint: "#E9DFFF",
    iconColor: "#7046A3",
  },
  {
    section: "settings",
    icon: "⚙",
    title: "Settings",
    description: "Manage your profile and app preferences.",
    tint: "#FFF1BD",
    iconColor: "#856300",
  },
];

export default function HomeScreen({
  onOpenProfile,
  onOpenSection,
  onOpenNotification,
  notifications,
  currentProfile,
  profiles,
  onSelectProfile,
}: HomeScreenProps) {
  const { darkMode } = useAppTheme();
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [profilePickerVisible, setProfilePickerVisible] = useState(false);

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle={darkMode ? "light-content" : "dark-content"} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <View style={styles.brandPill}>
            <View style={styles.brandDot} />
            <Text style={styles.brandName}>Gather</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Notifications, ${notifications.length} items`}
            onPress={() => setNotificationsVisible(true)}
            style={styles.notificationButton}
          >
            <Text style={styles.bellIcon}>🔔</Text>
            <View style={styles.notificationBadge}>
              <Text style={styles.notificationBadgeText}>
                {notifications.length}
              </Text>
            </View>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Previewing as ${currentProfile.name}. Switch profile.`}
          onPress={() => setProfilePickerVisible(true)}
          style={({ pressed }) => [
            styles.profileSwitcher,
            pressed && styles.optionPressed,
          ]}
        >
          <View style={styles.profileSwitcherCopy}>
            <Text style={styles.profileSwitcherLabel}>PREVIEWING AS</Text>
            <Text style={styles.profileSwitcherName}>
              {currentProfile.name}
            </Text>
          </View>
          <Text style={styles.profileSwitcherChevron}>⌄</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View ${currentProfile.name}'s profile`}
          onPress={() => onOpenProfile(currentProfile.id)}
          style={({ pressed }) => [
            styles.viewOwnProfileButton,
            pressed && styles.optionPressed,
          ]}
        >
          <Text style={styles.viewOwnProfileText}>View my profile</Text>
        </Pressable>

        <Text style={styles.eyebrow}>YOUR PLANS, TOGETHER</Text>
        <Text style={styles.title}>Make time for your people.</Text>
        <Text style={styles.subtitle}>
          What would you like to do today?
        </Text>

        <View style={styles.options}>
          {homeOptions.map((option) => (
            <Pressable
              key={option.section}
              accessibilityRole="button"
              accessibilityLabel={`${option.title}. ${option.description}`}
              onPress={() => onOpenSection(option.section)}
              style={({ pressed }) => [
                styles.optionCard,
                pressed && styles.optionPressed,
              ]}
            >
              <View
                style={[
                  styles.optionIcon,
                  { backgroundColor: option.tint },
                ]}
              >
                <Text style={[styles.optionIconText, { color: option.iconColor }]}>
                  {option.icon}
                </Text>
              </View>
              <View style={styles.optionCopy}>
                <Text style={styles.optionTitle}>{option.title}</Text>
                <Text style={styles.optionDescription}>
                  {option.description}
                </Text>
              </View>
              <Text style={styles.chevron} accessibilityElementsHidden>
                ›
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.previewNote}>
          You’re exploring Gather in preview mode. Your changes aren’t saved.
        </Text>
      </ScrollView>
      <Modal
        animationType="fade"
        onRequestClose={() => setNotificationsVisible(false)}
        transparent
        visible={notificationsVisible}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityLabel="Close notifications"
            accessibilityRole="button"
            onPress={() => setNotificationsVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="box-none" style={styles.notificationPosition}>
            <View style={styles.notificationPanel}>
              <View style={styles.notificationHeader}>
                <View style={styles.notificationHeaderCopy}>
                  <Text style={styles.notificationTitle}>Notifications</Text>
                  <Text style={styles.notificationSubtitle}>
                    Preview only; no push or email is sent
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel="Close notifications"
                  accessibilityRole="button"
                  onPress={() => setNotificationsVisible(false)}
                  style={styles.closeButton}
                >
                  <Text style={styles.closeButtonText}>×</Text>
                </Pressable>
              </View>
              {notifications.map((notification, index) => (
                <View key={notification.id}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${notification.title}. ${notification.description}`}
                    onPress={() => {
                      setNotificationsVisible(false);
                      onOpenNotification(notification);
                    }}
                    style={({ pressed }) => [
                      styles.notificationRow,
                      pressed && styles.optionPressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.notificationIcon,
                        { backgroundColor: notification.tint },
                      ]}
                    >
                      <Text
                        style={[
                          styles.notificationIconText,
                          { color: notification.iconColor },
                        ]}
                      >
                        {notification.icon}
                      </Text>
                    </View>
                    <View style={styles.notificationCopy}>
                      <View style={styles.notificationRowHeading}>
                        <Text style={styles.notificationRowTitle}>
                          {notification.title}
                        </Text>
                        <Text style={styles.notificationTime}>
                          {notification.time}
                        </Text>
                      </View>
                      <Text style={styles.notificationDescription}>
                        {notification.description}
                      </Text>
                    </View>
                  </Pressable>
                  {index < notifications.length - 1 && (
                    <View style={styles.notificationDivider} />
                  )}
                </View>
              ))}
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        animationType="fade"
        onRequestClose={() => setProfilePickerVisible(false)}
        transparent
        visible={profilePickerVisible}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityLabel="Close profile switcher"
            accessibilityRole="button"
            onPress={() => setProfilePickerVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="box-none" style={styles.profilePickerPosition}>
            <View style={styles.profilePickerPanel}>
              <Text style={styles.notificationTitle}>Switch profile</Text>
              <Text style={styles.notificationSubtitle}>
                Each profile has its own schedule and invitation inbox.
              </Text>
              <ScrollView
                style={styles.profileOptionList}
                keyboardShouldPersistTaps="handled"
              >
                {profiles.map((profile) => (
                  <Pressable
                    key={profile.id}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: currentProfile.id === profile.id,
                    }}
                    onPress={() => {
                      onSelectProfile(profile.id);
                      setProfilePickerVisible(false);
                    }}
                    style={[
                      styles.profileOption,
                      currentProfile.id === profile.id &&
                        styles.profileOptionSelected,
                    ]}
                  >
                    <View style={styles.profileOptionAvatar}>
                      <Text style={styles.profileOptionAvatarText}>
                        {profile.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => part[0]?.toUpperCase() ?? "")
                          .join("")}
                      </Text>
                    </View>
                    <View style={styles.profileOptionCopy}>
                      <Text style={styles.profileOptionName}>
                        {profile.name}
                      </Text>
                      <Text style={styles.profileOptionEmail}>
                        {profile.email}
                      </Text>
                    </View>
                    {currentProfile.id === profile.id && (
                      <Text style={styles.profileOptionCheck}>✓</Text>
                    )}
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={styles.profilePickerNote}>
                Local test profiles only. Changes reset when the app restarts.
              </Text>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export function SectionPreviewScreen({
  section,
  onBack,
}: {
  section: AppSection;
  onBack: () => void;
}) {
  const { darkMode } = useAppTheme();
  const sectionContent = {
    social: {
      title: "Social",
      cardTitle: "Friends make plans better",
      description:
        "Friend connections, groups, and invitations will live here. These features are coming soon.",
    },
    settings: {
      title: "Settings",
      cardTitle: "Make Gather yours",
      description:
        "Your profile, notification choices, and app preferences will live here. These features are coming soon.",
    },
    events: {
      title: "Events",
      cardTitle: "Your next great plan",
      description:
        "Event ideas and planning tools will live here. This feature is coming soon.",
    },
  }[section];

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle={darkMode ? "light-content" : "dark-content"} />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>‹  Home</Text>
        </Pressable>
        <View style={styles.brandPill}>
          <View style={styles.brandDot} />
          <Text style={styles.brandName}>Gather</Text>
        </View>
        <Text style={styles.eyebrow}>YOUR GATHER SPACE</Text>
        <Text style={styles.title}>{sectionContent.title}</Text>
        <View style={styles.previewCard}>
          <Text style={styles.previewCardTitle}>{sectionContent.cardTitle}</Text>
          <Text style={styles.previewCardDescription}>
            {sectionContent.description}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={onBack}
          style={styles.homeButton}
        >
          <Text style={styles.homeButtonText}>Back to home</Text>
        </Pressable>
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
    justifyContent: "center",
    padding: 22,
    paddingVertical: 30,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 28,
  },
  profileSwitcher: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F0BED6",
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 9,
    marginBottom: 4,
  },
  profileSwitcherCopy: {
    flex: 1,
  },
  profileSwitcherLabel: {
    color: "#5B7184",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  profileSwitcherName: {
    color: "#263D52",
    fontSize: 15,
    fontWeight: "800",
    marginTop: 2,
  },
  profileSwitcherChevron: {
    color: "#087E79",
    fontSize: 23,
    fontWeight: "800",
    paddingHorizontal: 5,
  },
  viewOwnProfileButton: {
    alignSelf: "flex-end",
    marginBottom: 24,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  viewOwnProfileText: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "800",
    textDecorationLine: "underline",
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
  },
  notificationButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F0BED6",
    borderRadius: 18,
  },
  bellIcon: {
    fontSize: 21,
  },
  notificationBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#C21868",
    borderRadius: 10,
    paddingHorizontal: 4,
  },
  notificationBadgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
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
    marginBottom: 8,
  },
  title: {
    color: "#263D52",
    fontSize: 32,
    fontWeight: "800",
    lineHeight: 39,
  },
  subtitle: {
    color: "#355965",
    fontSize: 16,
    lineHeight: 23,
    marginTop: 10,
    marginBottom: 24,
  },
  options: {
    gap: 14,
  },
  optionCard: {
    minHeight: 104,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 16,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  optionPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.99 }],
  },
  optionIcon: {
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
  },
  optionIconText: {
    fontSize: 21,
    fontWeight: "800",
  },
  optionCopy: {
    flex: 1,
    paddingHorizontal: 14,
  },
  optionTitle: {
    color: "#263D52",
    fontSize: 18,
    fontWeight: "800",
  },
  optionDescription: {
    color: "#5B7184",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  chevron: {
    color: "#C21868",
    fontSize: 29,
    fontWeight: "500",
    marginLeft: 2,
  },
  previewNote: {
    color: "#355965",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 22,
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
    marginBottom: 20,
  },
  backButtonText: {
    color: "#087E79",
    fontSize: 14,
    fontWeight: "700",
  },
  previewCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 22,
    marginTop: 22,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  previewCardTitle: {
    color: "#263D52",
    fontSize: 19,
    fontWeight: "800",
    marginBottom: 8,
  },
  previewCardDescription: {
    color: "#5B7184",
    fontSize: 15,
    lineHeight: 22,
  },
  homeButton: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 20,
    marginTop: 20,
  },
  homeButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  modalRoot: {
    flex: 1,
    backgroundColor: "rgba(12, 31, 38, 0.24)",
  },
  notificationPosition: {
    alignItems: "flex-end",
    paddingTop: 54,
    paddingHorizontal: 16,
  },
  notificationPanel: {
    width: "100%",
    maxWidth: 390,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 17,
    shadowColor: "#263D52",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 10,
  },
  notificationHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  notificationHeaderCopy: {
    flex: 1,
  },
  notificationTitle: {
    color: "#263D52",
    fontSize: 20,
    fontWeight: "800",
  },
  notificationSubtitle: {
    color: "#5B7184",
    fontSize: 12,
    marginTop: 3,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FBF9FC",
    borderRadius: 13,
  },
  closeButtonText: {
    color: "#5B7184",
    fontSize: 25,
    lineHeight: 28,
  },
  notificationRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
  },
  notificationIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    marginRight: 12,
  },
  notificationIconText: {
    fontSize: 19,
    fontWeight: "800",
  },
  notificationCopy: {
    flex: 1,
  },
  notificationRowHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  notificationRowTitle: {
    flex: 1,
    color: "#263D52",
    fontSize: 14,
    fontWeight: "800",
  },
  notificationTime: {
    color: "#84939F",
    fontSize: 10,
  },
  notificationDescription: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  notificationDivider: {
    height: 1,
    backgroundColor: "#E8DDEB",
  },
  profilePickerPosition: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  profilePickerPanel: {
    width: "100%",
    maxWidth: 410,
    maxHeight: "85%",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 18,
    shadowColor: "#263D52",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 10,
  },
  profileOptionList: {
    flexGrow: 0,
    marginTop: 12,
  },
  profileOption: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#E8DDEB",
    paddingVertical: 8,
  },
  profileOptionSelected: {
    backgroundColor: "#F6FBFB",
  },
  profileOptionAvatar: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D5F7F0",
    borderRadius: 14,
  },
  profileOptionAvatarText: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "800",
  },
  profileOptionCopy: {
    flex: 1,
    paddingHorizontal: 11,
  },
  profileOptionName: {
    color: "#263D52",
    fontSize: 14,
    fontWeight: "800",
  },
  profileOptionEmail: {
    color: "#5B7184",
    fontSize: 11,
    marginTop: 3,
  },
  profileOptionCheck: {
    color: "#087E79",
    fontSize: 18,
    fontWeight: "800",
    paddingHorizontal: 5,
  },
  profilePickerNote: {
    color: "#5B7184",
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 12,
  },
});
