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
import ProfileNameLink from "./ProfileNameLink";

type SocialSection = "home" | "add" | "suggested";

export type SocialProfile = {
  id: string;
  name: string;
  email: string;
  note: string;
};

export const localPreviewProfile: SocialProfile = {
  id: "you",
  name: "Your profile",
  email: "you@example.test",
  note: "Main preview account",
};

export const sampleSocialProfiles: SocialProfile[] = [
  {
    id: "alex",
    name: "Alex Morgan",
    email: "alex.morgan@example.test",
    note: "Enjoys organising movie nights",
  },
  {
    id: "jamie",
    name: "Jamie Taylor",
    email: "jamie.taylor@example.test",
    note: "Likes weekend trips",
  },
  {
    id: "riley",
    name: "Riley Parker",
    email: "riley.parker@example.test",
    note: "Always up for a new plan",
  },
  {
    id: "morgan",
    name: "Morgan Lee",
    email: "morgan.lee@example.test",
    note: "Wants to plan events with you",
  },
  {
    id: "casey",
    name: "Casey Chen",
    email: "casey.chen@example.test",
    note: "Suggested from your contacts",
  },
  {
    id: "taylor",
    name: "Taylor Brooks",
    email: "taylor.brooks@example.test",
    note: "New to Gather",
  },
];

export const previewProfiles = [localPreviewProfile, ...sampleSocialProfiles];

export const initialFriendIdsByProfile: Record<string, string[]> = {
  you: ["alex", "jamie"],
  alex: ["you", "jamie"],
  jamie: ["you", "alex"],
  riley: ["you"],
  morgan: [],
  casey: [],
  taylor: [],
};

export const initialIncomingRequestIdsByProfile: Record<string, string[]> = {
  you: ["morgan", "casey"],
};

type SocialScreenProps = {
  onOpenProfile: (profileId: string) => void;
  onBack: () => void;
  currentProfileId: string;
  profiles: SocialProfile[];
  friends: SocialProfile[];
  incomingRequests: SocialProfile[];
  outgoingRequests: string[];
  onAcceptRequest: (profile: SocialProfile) => void;
  onDeclineRequest: (profileId: string) => void;
  onRemoveFriend: (profileId: string) => void;
  onSendFriendRequest: (profileId: string) => void;
  onCancelFriendRequest: (profileId: string) => void;
};

export default function SocialScreen({
  onOpenProfile,
  onBack,
  currentProfileId,
  profiles,
  friends,
  incomingRequests,
  outgoingRequests,
  onAcceptRequest,
  onDeclineRequest,
  onRemoveFriend,
  onSendFriendRequest,
  onCancelFriendRequest,
}: SocialScreenProps) {
  const { darkMode } = useAppTheme();
  const [section, setSection] = useState<SocialSection>("home");
  const [searchText, setSearchText] = useState("");
  const [message, setMessage] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [friendMessage, setFriendMessage] = useState("");
  const currentProfileName =
    profiles.find((profile) => profile.id === currentProfileId)?.name ??
    "Preview profile";
  const matchingProfiles = profiles.filter((profile) => {
    const query = searchText.trim().toLowerCase();
    if (profile.id === currentProfileId) return false;
    return (
      !query ||
      profile.name.toLowerCase().includes(query) ||
      profile.email.toLowerCase().includes(query)
    );
  });

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (section !== "home") {
          setSection("home");
          setMessage("");
        } else {
          onBack();
        }
        return true;
      }
    );

    return () => subscription.remove();
  }, [onBack, section]);

  function handleBack() {
    if (section !== "home") {
      setSection("home");
      setMessage("");
    } else {
      onBack();
    }
  }

  function searchFriends() {
    if (!searchText.trim()) {
      setMessage("Showing all sample profiles below.");
      return;
    }

    setMessage(
      matchingProfiles.length === 0
        ? "No sample profiles match that search."
        : `${matchingProfiles.length} sample ${
            matchingProfiles.length === 1 ? "profile" : "profiles"
          } found below.`
    );
  }

  function respondToRequest(request: SocialProfile, accepted: boolean) {
    if (accepted) {
      onAcceptRequest(request);
    } else {
      onDeclineRequest(request.id);
    }
    setRequestMessage(
      `${request.name}’s sample request ${accepted ? "accepted" : "declined"}.`
    );
  }

  function sendFriendRequest(profile: SocialProfile) {
    onSendFriendRequest(profile.id);
    setFriendMessage(`Friend request sent to ${profile.name} in this preview.`);
  }

  function cancelFriendRequest(profile: SocialProfile) {
    onCancelFriendRequest(profile.id);
    setFriendMessage(`Request to ${profile.name} cancelled.`);
  }

  function removeFriend(friend: SocialProfile) {
    onRemoveFriend(friend.id);
    setFriendMessage(`${friend.name} removed from your sample friends.`);
  }

  const pageTitle =
    section === "add"
      ? "Add friends"
      : section === "suggested"
        ? "Suggested friends"
        : "Social";

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle={darkMode ? "light-content" : "dark-content"} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          onPress={handleBack}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>
            {section === "home" ? "‹  Home" : "‹  Social"}
          </Text>
        </Pressable>

        <View style={styles.brandPill}>
          <View style={styles.brandDot} />
          <Text style={styles.brandName}>Gather</Text>
        </View>

        <Text style={styles.profileContext}>
          Previewing as {currentProfileName}
        </Text>
        <Text style={styles.eyebrow}>YOUR PEOPLE</Text>
        <Text style={styles.title}>{pageTitle}</Text>
        <Text style={styles.subtitle}>
          {section === "home"
            ? "Bring your friends together and make planning easier."
            : section === "add"
              ? "Look up people you know to connect on Gather."
              : "Discover people you may want to plan with."}
        </Text>

        {section === "home" && (
          <View style={styles.optionList}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSection("add");
                setMessage("");
              }}
              style={({ pressed }) => [
                styles.optionCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.optionIcon, styles.addIcon]}>
                <Text style={[styles.optionIconText, styles.addIconText]}>
                  ＋
                </Text>
              </View>
              <View style={styles.optionCopy}>
                <Text style={styles.optionTitle}>Add friends</Text>
                <Text style={styles.optionDescription}>
                  Find and connect with people you know.
                </Text>
              </View>
              <Text style={styles.chevron} accessibilityElementsHidden>
                ›
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSection("suggested");
                setMessage("");
              }}
              style={({ pressed }) => [
                styles.optionCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.optionIcon, styles.suggestedIcon]}>
                <Text
                  style={[
                    styles.optionIconText,
                    styles.suggestedIconText,
                  ]}
                >
                  ✦
                </Text>
              </View>
              <View style={styles.optionCopy}>
                <Text style={styles.optionTitle}>Suggested friends</Text>
                <Text style={styles.optionDescription}>
                  See people you might already know.
                </Text>
              </View>
              <Text style={styles.chevron} accessibilityElementsHidden>
                ›
              </Text>
            </Pressable>
          </View>
        )}

        {section === "home" && (
          <View style={styles.requestsCard}>
            <View style={styles.requestsHeader}>
              <Text style={styles.cardTitle}>Incoming friend requests</Text>
              <View style={styles.requestCount}>
                <Text style={styles.requestCountText}>
                  {incomingRequests.length}
                </Text>
              </View>
            </View>
            {incomingRequests.length === 0 ? (
              <Text style={styles.noRequests}>
                You’re all caught up. No sample requests left.
              </Text>
            ) : (
              incomingRequests.map((request) => (
                <View key={request.id} style={styles.requestRow}>
                  <View style={styles.requestAvatar}>
                    <Text style={styles.requestAvatarText}>
                      {request.name
                        .split(/\s+/)
                        .map((part) => part[0]?.toUpperCase() ?? "")
                        .join("")}
                    </Text>
                  </View>
                  <View style={styles.requestCopy}>
                    <Text style={styles.requestName}>{request.name}</Text>
                    <Text style={styles.requestNote}>{request.note}</Text>
                    <View style={styles.requestActions}>
                      <Pressable
                        accessibilityLabel={`Accept ${request.name}'s friend request`}
                        accessibilityRole="button"
                        onPress={() => respondToRequest(request, true)}
                        style={({ pressed }) => [
                          styles.acceptButton,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={styles.acceptButtonText}>Accept</Text>
                      </Pressable>
                      <Pressable
                        accessibilityLabel={`Decline ${request.name}'s friend request`}
                        accessibilityRole="button"
                        onPress={() => respondToRequest(request, false)}
                        style={({ pressed }) => [
                          styles.declineButton,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={styles.declineButtonText}>Decline</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))
            )}
            {!!requestMessage && (
              <Text
                accessibilityLiveRegion="polite"
                style={styles.requestMessage}
              >
                {requestMessage}
              </Text>
            )}
            <Text style={styles.requestPreviewNote}>
              Sample requests only. No notifications are sent.
            </Text>
          </View>
        )}

        {section === "home" && (
          <View style={styles.friendsCard}>
            <View style={styles.friendsHeader}>
              <Text style={styles.cardTitle}>Your friends</Text>
              <View style={styles.requestCount}>
                <Text style={styles.requestCountText}>{friends.length}</Text>
              </View>
            </View>
            {friends.length === 0 ? (
              <Text style={styles.noRequests}>
                No sample friends yet. Add someone from the Add friends page.
              </Text>
            ) : (
              friends.map((friend) => (
                <View key={friend.id} style={styles.friendRow}>
                  <View style={styles.requestAvatar}>
                    <Text style={styles.requestAvatarText}>
                      {friend.name
                        .split(/\s+/)
                        .map((part) => part[0]?.toUpperCase() ?? "")
                        .join("")}
                    </Text>
                  </View>
                  <View style={styles.friendCopy}>
                    <ProfileNameLink
                      name={friend.name}
                      onOpenProfile={onOpenProfile}
                      profileId={friend.id}
                      textStyle={styles.requestName}
                    />
                    <Text style={styles.requestNote}>{friend.note}</Text>
                  </View>
                  <Pressable
                    accessibilityLabel={`Remove ${friend.name} from friends`}
                    accessibilityRole="button"
                    onPress={() => removeFriend(friend)}
                    style={({ pressed }) => [
                      styles.removeFriendButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.removeFriendButtonText}>Remove</Text>
                  </Pressable>
                </View>
              ))
            )}
            {!!friendMessage && (
              <Text accessibilityLiveRegion="polite" style={styles.friendMessage}>
                {friendMessage}
              </Text>
            )}
            <Text style={styles.requestPreviewNote}>
              Sample friends only. Changes reset when the app restarts.
            </Text>
          </View>
        )}

        {section === "add" && (
          <View style={styles.contentCard}>
            <Text style={styles.cardTitle}>Search for a friend</Text>
            <Text style={styles.cardDescription}>
              Search by their name or email address.
            </Text>
            <TextInput
              accessibilityLabel="Search friends by name or email"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={(value) => {
                setSearchText(value);
                setMessage("");
              }}
              onSubmitEditing={searchFriends}
              placeholder="Name or email address"
              placeholderTextColor="#84939F"
              returnKeyType="search"
              style={styles.searchInput}
              value={searchText}
            />
            <Pressable
              accessibilityRole="button"
              onPress={searchFriends}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryButtonText}>Search</Text>
            </Pressable>
            {!!message && (
              <Text accessibilityLiveRegion="polite" style={styles.message}>
                {message}
              </Text>
            )}
            <View style={styles.directoryList}>
              {matchingProfiles.length === 0 ? (
                <Text style={styles.directoryEmpty}>
                  No sample profiles match your search.
                </Text>
              ) : (
                matchingProfiles.map((profile) => {
                  const isFriend = friends.some(
                    (friend) => friend.id === profile.id
                  );
                  const incomingRequest = incomingRequests.some(
                    (request) => request.id === profile.id
                  );
                  const outgoingRequest = outgoingRequests.includes(
                    profile.id
                  );
                  const actionLabel = isFriend
                    ? "Friends"
                    : incomingRequest
                      ? "Accept"
                      : outgoingRequest
                        ? "Cancel"
                        : "Send request";

                  return (
                    <View key={profile.id} style={styles.directoryRow}>
                      <View style={styles.requestAvatar}>
                        <Text style={styles.requestAvatarText}>
                          {profile.name
                            .split(/\s+/)
                            .map((part) => part[0]?.toUpperCase() ?? "")
                            .join("")}
                        </Text>
                      </View>
                      <View style={styles.directoryCopy}>
                        <ProfileNameLink
                          name={profile.name}
                          onOpenProfile={onOpenProfile}
                          profileId={profile.id}
                          textStyle={styles.requestName}
                        />
                        <Text style={styles.requestNote}>{profile.note}</Text>
                      </View>
                      <Pressable
                        accessibilityLabel={`${actionLabel} ${profile.name}`}
                        accessibilityRole="button"
                        disabled={isFriend}
                        onPress={() => {
                          if (incomingRequest) {
                            const request = incomingRequests.find(
                              (item) => item.id === profile.id
                            );
                            if (request) respondToRequest(request, true);
                          } else if (outgoingRequest) {
                            cancelFriendRequest(profile);
                          } else if (!isFriend) {
                            sendFriendRequest(profile);
                          }
                        }}
                        style={({ pressed }) => [
                          styles.directoryActionButton,
                          isFriend && styles.directoryActionDisabled,
                          pressed && !isFriend && styles.pressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.directoryActionText,
                            isFriend && styles.directoryActionDisabledText,
                          ]}
                        >
                          {actionLabel}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })
              )}
            </View>
            {!!friendMessage && (
              <Text accessibilityLiveRegion="polite" style={styles.friendMessage}>
                {friendMessage}
              </Text>
            )}
            <Text style={styles.previewNote}>
              Sample profiles only. Requests are simulated and aren’t sent.
            </Text>
          </View>
        )}

        {section === "suggested" && (
          <View style={styles.emptyCard}>
            <View style={[styles.optionIcon, styles.suggestedIcon]}>
              <Text style={[styles.optionIconText, styles.suggestedIconText]}>
                ✦
              </Text>
            </View>
            <Text style={styles.cardTitle}>Suggestions are coming soon</Text>
            <Text style={styles.cardDescription}>
              Suggested friends will appear here once Gather can safely connect
              you with people you know. No contacts have been uploaded.
            </Text>
          </View>
        )}

        {section === "home" && (
          <Text style={styles.previewNote}>
            Friends and suggestions are a preview and aren’t connected yet.
          </Text>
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
  profileContext: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "700",
    marginTop: -7,
    marginBottom: 8,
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
  optionList: {
    gap: 14,
    marginBottom: 18,
  },
  optionCard: {
    minHeight: 100,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 15,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  pressed: {
    opacity: 0.78,
  },
  optionIcon: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
  },
  addIcon: {
    backgroundColor: "#D5F7F0",
  },
  addIconText: {
    color: "#087E79",
  },
  suggestedIcon: {
    backgroundColor: "#FFE1EF",
  },
  suggestedIconText: {
    color: "#C21868",
  },
  optionIconText: {
    fontSize: 25,
    fontWeight: "700",
  },
  optionCopy: {
    flex: 1,
    paddingHorizontal: 14,
  },
  optionTitle: {
    color: "#263D52",
    fontSize: 17,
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
  },
  contentCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 19,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  cardTitle: {
    color: "#263D52",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 6,
  },
  cardDescription: {
    color: "#5B7184",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  searchInput: {
    minHeight: 51,
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 16,
    paddingHorizontal: 14,
    color: "#263D52",
    fontSize: 15,
    marginBottom: 12,
  },
  primaryButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 18,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  message: {
    color: "#A41458",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  previewNote: {
    color: "#355965",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 20,
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 23,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  requestsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 16,
    marginBottom: 4,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  requestsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 8,
  },
  requestCount: {
    minWidth: 25,
    height: 25,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFE1EF",
    borderRadius: 13,
    paddingHorizontal: 7,
  },
  requestCountText: {
    color: "#C21868",
    fontSize: 12,
    fontWeight: "800",
  },
  requestRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#E8DDEB",
  },
  requestAvatar: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: "#D5F7F0",
  },
  requestAvatarText: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "800",
  },
  requestCopy: {
    flex: 1,
    paddingLeft: 11,
  },
  requestName: {
    color: "#263D52",
    fontSize: 14,
    fontWeight: "800",
  },
  requestNote: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  requestActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  acceptButton: {
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 12,
    paddingHorizontal: 13,
  },
  acceptButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  declineButton: {
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 12,
    paddingHorizontal: 13,
  },
  declineButtonText: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "700",
  },
  requestMessage: {
    color: "#087E79",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  requestPreviewNote: {
    color: "#5B7184",
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 12,
  },
  noRequests: {
    color: "#5B7184",
    fontSize: 13,
    lineHeight: 19,
    paddingVertical: 8,
  },
  friendsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 16,
    marginTop: 14,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  friendsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 8,
  },
  friendRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#E8DDEB",
  },
  friendCopy: {
    flex: 1,
    paddingHorizontal: 11,
  },
  removeFriendButton: {
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  removeFriendButtonText: {
    color: "#A41458",
    fontSize: 11,
    fontWeight: "700",
  },
  friendMessage: {
    color: "#087E79",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 9,
  },
  directoryList: {
    marginTop: 14,
  },
  directoryEmpty: {
    color: "#5B7184",
    fontSize: 13,
    lineHeight: 19,
    paddingVertical: 8,
  },
  directoryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#E8DDEB",
  },
  directoryCopy: {
    flex: 1,
    paddingHorizontal: 10,
  },
  directoryActionButton: {
    minWidth: 86,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 12,
    paddingHorizontal: 8,
  },
  directoryActionDisabled: {
    backgroundColor: "#D5F7F0",
  },
  directoryActionText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
  },
  directoryActionDisabledText: {
    color: "#087E79",
  },
});
