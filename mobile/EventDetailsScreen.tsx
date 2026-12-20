import { useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
} from "react-native";
import type { EventUpdate, PlannedEvent } from "./eventUtils";
import {
  ThemedPressable as Pressable,
  ThemedSafeAreaView as SafeAreaView,
  ThemedText as Text,
  ThemedTextInput as TextInput,
  ThemedView as View,
  useAppTheme,
} from "./Theme";
import ProfileNameLink from "./ProfileNameLink";

type EventDetailsScreenProps = {
  event: PlannedEvent;
  onOpenProfile: (profileId: string) => void;
  activeProfileId: string;
  activeProfileName: string;
  updates: EventUpdate[];
  inviteableProfiles: { id: string; name: string }[];
  onBack: () => void;
  onAddInvitees: (inviteeIds: string[]) => void;
  onEditEvent: () => void;
  onOpenGroupChat: () => void;
  onAddUpdate: (message: string) => void;
  onRemoveInvitee: (inviteeName: string, inviteeId: string | null) => void;
};

function formatUpdateDate(timestamp: number) {
  return new Date(timestamp).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function EventDetailsScreen({
  event,
  onOpenProfile,
  activeProfileId,
  activeProfileName,
  updates,
  inviteableProfiles,
  onBack,
  onAddInvitees,
  onEditEvent,
  onOpenGroupChat,
  onAddUpdate,
  onRemoveInvitee,
}: EventDetailsScreenProps) {
  const { darkMode } = useAppTheme();
  const [draft, setDraft] = useState("");
  const [invitePickerVisible, setInvitePickerVisible] = useState(false);
  const [selectedInviteeIds, setSelectedInviteeIds] = useState<string[]>([]);
  const isHost = event.createdById === activeProfileId;
  const eventDate = new Date(event.startsAt);
  const recurrenceLabel =
    event.recurrence === "weekly"
      ? "Every week"
      : event.recurrence === "monthly"
        ? "Every month"
        : event.recurrence === "yearly"
          ? "Every year"
          : "Does not repeat";
  const availableInvitees = inviteableProfiles.filter(
    (profile) => !event.inviteeIds.includes(profile.id)
  );

  function publishUpdate() {
    const message = draft.trim();
    if (!message) return;
    onAddUpdate(message);
    setDraft("");
  }

  function confirmRemoveInvitee(
    inviteeName: string,
    inviteeId: string | null
  ) {
    Alert.alert(
      "Remove invitee?",
      `${inviteeName} will be removed from this event and its group chat.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => onRemoveInvitee(inviteeName, inviteeId),
        },
      ]
    );
  }

  function toggleInvitee(profileId: string) {
    setSelectedInviteeIds((currentIds) =>
      currentIds.includes(profileId)
        ? currentIds.filter((id) => id !== profileId)
        : [...currentIds, profileId]
    );
  }

  function addSelectedInvitees() {
    if (!selectedInviteeIds.length) return;
    onAddInvitees(selectedInviteeIds);
    setSelectedInviteeIds([]);
    setInvitePickerVisible(false);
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
            onPress={onBack}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>‹  Back</Text>
          </Pressable>

          <View style={styles.brandPill}>
            <View style={styles.brandDot} />
            <Text style={styles.brandName}>Gather</Text>
          </View>
          <Text style={styles.profileContext}>
            Previewing as {activeProfileName}
          </Text>

          {!!event.photoUri && (
            <Image
              accessibilityLabel={`${event.title} event photo`}
              source={{ uri: event.photoUri }}
              resizeMode="cover"
              style={styles.heroImage}
            />
          )}
          <Text style={styles.eyebrow}>EVENT DETAILS</Text>
          <Text style={styles.title}>{event.title}</Text>
          <View style={styles.hostedBy}>
            <Text style={styles.subtitle}>Hosted by </Text>
            <ProfileNameLink
              name={event.createdByName}
              onOpenProfile={onOpenProfile}
              profileId={event.createdById}
              textStyle={styles.subtitle}
            />
          </View>

          <View style={styles.detailsCard}>
            <DetailRow
              label="When"
              value={`${eventDate.toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })} · ${eventDate.toLocaleTimeString(undefined, {
                hour: "numeric",
                minute: "2-digit",
              })}`}
            />
            <DetailRow label="Repeats" value={recurrenceLabel} />
            {!!event.location && (
              <DetailRow label="Where" value={event.location} />
            )}
            {!!event.cost && (
              <DetailRow label="Estimated cost" value={event.cost} />
            )}
            {!!event.details && (
              <DetailRow label="About" value={event.details} />
            )}
          </View>

          {isHost && (
            <Pressable
              accessibilityRole="button"
              onPress={onEditEvent}
              style={({ pressed }) => [
                styles.editEventButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.editEventButtonText}>Edit event details</Text>
            </Pressable>
          )}

          <View style={styles.inviteeCard}>
            <View style={styles.inviteeHeadingRow}>
              <Text style={styles.inviteeHeading}>Invitees</Text>
              {isHost && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setSelectedInviteeIds([]);
                    setInvitePickerVisible(true);
                  }}
                  style={styles.addInviteesButton}
                >
                  <Text style={styles.addInviteesText}>＋ Add people</Text>
                </Pressable>
              )}
            </View>
            {isHost && (
              <Text style={styles.inviteeManagementHint}>
                You can remove people here even before they RSVP.
              </Text>
            )}
            {event.invitees.length ? (
              event.invitees.map((inviteeName, index) => {
                const inviteeId = event.inviteeIds[index] ?? null;
                const response = inviteeId
                  ? event.responses[inviteeId]
                  : undefined;
                const responseLabel =
                  response === "accepted"
                    ? "Going"
                    : response === "declined"
                      ? "Declined"
                      : response === "pending"
                        ? "Awaiting RSVP"
                        : "Invited";
                return (
                  <View
                    key={`${inviteeId ?? inviteeName}-${index}`}
                    style={styles.inviteeRow}
                  >
                    <View style={styles.inviteeCopy}>
                      {inviteeId ? (
                        <ProfileNameLink
                          name={inviteeName}
                          onOpenProfile={onOpenProfile}
                          profileId={inviteeId}
                          textStyle={styles.inviteeName}
                        />
                      ) : (
                        <Text style={styles.inviteeName}>{inviteeName}</Text>
                      )}
                      <Text style={styles.inviteeStatus}>
                        {responseLabel}
                      </Text>
                    </View>
                    {isHost && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${inviteeName} from the event`}
                        onPress={() =>
                          confirmRemoveInvitee(inviteeName, inviteeId)
                        }
                        style={styles.removeInviteeButton}
                      >
                        <Text style={styles.removeInviteeText}>Remove</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })
            ) : (
              <Text style={styles.emptyInvitees}>
                No one else has been invited yet.
              </Text>
            )}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={onOpenGroupChat}
            style={({ pressed }) => [
              styles.chatButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.chatButtonText}>Open event group chat</Text>
            <Text style={styles.chatButtonHint}>
              {event.invitees.length + 1}{" "}
              {event.invitees.length === 0 ? "person" : "people"} · host and
              invitees
            </Text>
          </Pressable>

          <View style={styles.feedHeading}>
            <View>
              <Text style={styles.sectionTitle}>Event updates</Text>
              <Text style={styles.sectionHint}>
                Updates from the host as the event gets closer.
              </Text>
            </View>
            <Text style={styles.feedIcon}>↗</Text>
          </View>

          {isHost && (
            <View style={styles.composerCard}>
              <Text style={styles.composerLabel}>Post an update</Text>
              <TextInput
                accessibilityLabel="Event update"
                multiline
                onChangeText={setDraft}
                placeholder="Share a reminder or new event information..."
                placeholderTextColor="#84939F"
                style={styles.composerInput}
                value={draft}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !draft.trim() }}
                disabled={!draft.trim()}
                onPress={publishUpdate}
                style={({ pressed }) => [
                  styles.postButton,
                  !draft.trim() && styles.disabledButton,
                  pressed && draft.trim() && styles.buttonPressed,
                ]}
              >
                <Text style={styles.postButtonText}>Post update</Text>
              </Pressable>
            </View>
          )}

          {updates.length ? (
            <View style={styles.feedList}>
              {[...updates]
                .sort((first, second) => second.createdAt - first.createdAt)
                .map((update) => (
                  <View key={update.id} style={styles.updateCard}>
                    <View style={styles.updateHeader}>
                      <ProfileNameLink
                        name={update.authorName}
                        onOpenProfile={onOpenProfile}
                        profileId={update.authorId}
                        textStyle={styles.updateAuthor}
                      />
                      <Text style={styles.updateDate}>
                        {formatUpdateDate(update.createdAt)}
                      </Text>
                    </View>
                    <Text style={styles.updateMessage}>{update.message}</Text>
                  </View>
                ))}
            </View>
          ) : (
            <View style={styles.emptyFeed}>
              <Text style={styles.emptyFeedTitle}>No updates yet</Text>
              <Text style={styles.emptyFeedText}>
                {isHost
                  ? "Post information here so everyone can find it as the event gets closer."
                  : "The host can post reminders and new event information here."}
              </Text>
            </View>
          )}
          <Text style={styles.previewNotice}>
            This is a local app preview. Event updates are not sent as
            notifications.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
      <Modal
        animationType="fade"
        onRequestClose={() => setInvitePickerVisible(false)}
        transparent
        visible={invitePickerVisible}
      >
        <View style={styles.inviteModalRoot}>
          <Pressable
            accessibilityLabel="Close add people"
            accessibilityRole="button"
            onPress={() => setInvitePickerVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.inviteModalCard}>
            <Text style={styles.inviteModalTitle}>Add people</Text>
            <Text style={styles.inviteModalDescription}>
              Choose friends or preview profiles to invite to {event.title}.
            </Text>
            {availableInvitees.length ? (
              <ScrollView
                contentContainerStyle={styles.invitePickerList}
                style={styles.invitePickerScroll}
              >
                {availableInvitees.map((profile) => {
                  const selected = selectedInviteeIds.includes(profile.id);
                  return (
                    <Pressable
                      key={profile.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      onPress={() => toggleInvitee(profile.id)}
                      style={styles.invitePickerRow}
                    >
                      <View
                        style={[
                          styles.inviteeCheckbox,
                          selected && styles.inviteeCheckboxSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.inviteeCheckboxText,
                            selected && styles.inviteeCheckboxTextSelected,
                          ]}
                        >
                          {selected ? "✓" : ""}
                        </Text>
                      </View>
                      <Text style={styles.inviteeName}>{profile.name}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <Text style={styles.noInviteesAvailable}>
                Everyone in the preview is already invited.
              </Text>
            )}
            <View style={styles.inviteModalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setInvitePickerVisible(false)}
                style={styles.cancelInviteButton}
              >
                <Text style={styles.cancelInviteText}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !selectedInviteeIds.length }}
                disabled={!selectedInviteeIds.length}
                onPress={addSelectedInvitees}
                style={[
                  styles.confirmInviteButton,
                  !selectedInviteeIds.length && styles.disabledButton,
                ]}
              >
                <Text style={styles.confirmInviteText}>
                  {selectedInviteeIds.length
                    ? `Add ${selectedInviteeIds.length} ${
                        selectedInviteeIds.length === 1 ? "person" : "people"
                      }`
                    : "Add people"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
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
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 36,
    gap: 14,
  },
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 6,
  },
  backButtonText: {
    color: "#A61B5B",
    fontSize: 15,
    fontWeight: "800",
  },
  brandPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#16B8AA",
  },
  brandName: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "900",
  },
  profileContext: {
    color: "#718294",
    fontSize: 12,
    fontWeight: "700",
  },
  heroImage: {
    width: "100%",
    height: 190,
    borderRadius: 20,
    backgroundColor: "#E8DDEB",
  },
  eyebrow: {
    color: "#A61B5B",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginTop: 3,
  },
  title: {
    color: "#263D52",
    fontSize: 30,
    fontWeight: "900",
    lineHeight: 36,
    marginTop: -10,
  },
  subtitle: {
    color: "#5B7184",
    fontSize: 14,
    fontWeight: "600",
    marginTop: -10,
  },
  hostedBy: {
    flexDirection: "row",
    alignItems: "center",
  },
  detailsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 1,
  },
  detailRow: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#F0CBE0",
    gap: 4,
  },
  detailLabel: {
    color: "#718294",
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  detailValue: {
    color: "#263D52",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  editEventButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#B7EAE1",
    backgroundColor: "#D5F7F0",
  },
  editEventButtonText: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "900",
  },
  inviteeCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 13,
    gap: 8,
  },
  inviteeHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  inviteeHeading: {
    color: "#263D52",
    fontSize: 15,
    fontWeight: "900",
  },
  inviteeManagementHint: {
    color: "#718294",
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 2,
  },
  addInviteesButton: {
    minHeight: 32,
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "#D5F7F0",
    paddingHorizontal: 10,
  },
  addInviteesText: {
    color: "#087E79",
    fontSize: 11,
    fontWeight: "900",
  },
  inviteeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: "#F0CBE0",
  },
  inviteeCopy: {
    flex: 1,
    gap: 3,
  },
  inviteeName: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "800",
  },
  inviteeStatus: {
    color: "#718294",
    fontSize: 11,
  },
  removeInviteeButton: {
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: "#FFF0F6",
    paddingHorizontal: 11,
  },
  removeInviteeText: {
    color: "#C21868",
    fontSize: 11,
    fontWeight: "900",
  },
  emptyInvitees: {
    color: "#718294",
    fontSize: 13,
  },
  inviteModalRoot: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    backgroundColor: "rgba(25, 38, 48, 0.4)",
  },
  inviteModalCard: {
    maxHeight: "78%",
    backgroundColor: "#FFF5FA",
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  inviteModalTitle: {
    color: "#263D52",
    fontSize: 20,
    fontWeight: "900",
  },
  inviteModalDescription: {
    color: "#718294",
    fontSize: 13,
    lineHeight: 19,
  },
  invitePickerScroll: {
    flexGrow: 0,
  },
  invitePickerList: {
    gap: 8,
  },
  invitePickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    paddingHorizontal: 11,
  },
  inviteeCheckbox: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#B5C9D0",
    borderRadius: 7,
    backgroundColor: "#FFFFFF",
  },
  inviteeCheckboxSelected: {
    backgroundColor: "#087E79",
    borderColor: "#087E79",
  },
  inviteeCheckboxText: {
    color: "transparent",
    fontSize: 13,
    fontWeight: "900",
  },
  inviteeCheckboxTextSelected: {
    color: "#FFFFFF",
  },
  noInviteesAvailable: {
    color: "#718294",
    fontSize: 13,
    lineHeight: 19,
    paddingVertical: 8,
  },
  inviteModalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 9,
    marginTop: 2,
  },
  cancelInviteButton: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
  },
  cancelInviteText: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "800",
  },
  confirmInviteButton: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#087E79",
    paddingHorizontal: 14,
  },
  confirmInviteText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  chatButton: {
    borderRadius: 18,
    backgroundColor: "#087E79",
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 4,
  },
  chatButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },
  chatButtonHint: {
    color: "#D5F7F0",
    fontSize: 12,
    fontWeight: "600",
  },
  feedHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
  },
  sectionTitle: {
    color: "#263D52",
    fontSize: 20,
    fontWeight: "900",
  },
  sectionHint: {
    color: "#718294",
    fontSize: 12,
    marginTop: 3,
  },
  feedIcon: {
    color: "#087E79",
    fontSize: 22,
    fontWeight: "900",
  },
  composerCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  composerLabel: {
    color: "#263D52",
    fontSize: 13,
    fontWeight: "800",
  },
  composerInput: {
    minHeight: 84,
    borderWidth: 1,
    borderColor: "#E8D9EE",
    borderRadius: 13,
    padding: 11,
    color: "#263D52",
    fontSize: 14,
    textAlignVertical: "top",
  },
  postButton: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "#087E79",
  },
  disabledButton: {
    opacity: 0.5,
  },
  postButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  buttonPressed: {
    opacity: 0.8,
  },
  feedList: {
    gap: 10,
  },
  updateCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    padding: 15,
    gap: 9,
  },
  updateHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  updateAuthor: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "900",
  },
  updateDate: {
    color: "#84939F",
    fontSize: 11,
  },
  updateMessage: {
    color: "#34475A",
    fontSize: 14,
    lineHeight: 21,
  },
  emptyFeed: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    padding: 16,
    gap: 5,
  },
  emptyFeedTitle: {
    color: "#263D52",
    fontSize: 14,
    fontWeight: "800",
  },
  emptyFeedText: {
    color: "#718294",
    fontSize: 13,
    lineHeight: 19,
  },
  previewNotice: {
    color: "#84939F",
    fontSize: 11,
    textAlign: "center",
    lineHeight: 16,
  },
});
