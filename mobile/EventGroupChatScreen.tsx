import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
} from "react-native";
import type { EventChatMessage, PlannedEvent } from "./eventUtils";
import {
  ThemedPressable as Pressable,
  ThemedSafeAreaView as SafeAreaView,
  ThemedText as Text,
  ThemedTextInput as TextInput,
  ThemedView as View,
  useAppTheme,
} from "./Theme";
import ProfileNameLink from "./ProfileNameLink";

type EventGroupChatScreenProps = {
  event: PlannedEvent;
  onOpenProfile: (profileId: string) => void;
  activeProfileId: string;
  activeProfileName: string;
  messages: EventChatMessage[];
  isMuted: boolean;
  onBack: () => void;
  onToggleMute: () => void;
  onSendMessage: (message: string) => void;
};

function formatMessageTime(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function EventGroupChatScreen({
  event,
  onOpenProfile,
  activeProfileId,
  activeProfileName,
  messages,
  isMuted,
  onBack,
  onToggleMute,
  onSendMessage,
}: EventGroupChatScreenProps) {
  const { darkMode } = useAppTheme();
  const [draft, setDraft] = useState("");
  const participants = [
    { id: event.createdById, name: event.createdByName },
    ...event.invitees
      .map((name, index) => ({ id: event.inviteeIds[index], name }))
      .filter((invitee) => invitee.name !== event.createdByName),
  ];

  function sendMessage() {
    const message = draft.trim();
    if (!message) return;
    onSendMessage(message);
    setDraft("");
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle={darkMode ? "light-content" : "dark-content"} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardArea}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            onPress={onBack}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>‹  Event</Text>
          </Pressable>
          <Text numberOfLines={1} style={styles.title}>
            {event.title}
          </Text>
          <View style={styles.headerActions}>
            <Text style={styles.participantSummary}>
              {participants.length}{" "}
              {participants.length === 1 ? "person" : "people"} in this chat
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isMuted ? "Unmute chat notifications" : "Mute chat notifications"
              }
              accessibilityState={{ selected: isMuted }}
              onPress={onToggleMute}
              style={({ pressed }) => [
                styles.muteButton,
                isMuted && styles.mutedButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text
                style={[
                  styles.muteButtonText,
                  isMuted && styles.mutedButtonText,
                ]}
              >
                {isMuted ? "Unmute" : "Mute"}
              </Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.chatContent}
          keyboardShouldPersistTaps="handled"
          style={styles.messageList}
        >
          <View style={styles.participantsCard}>
            <Text style={styles.cardLabel}>EVENT GROUP</Text>
            <View style={styles.participantNames}>
              {participants.map((participant, index) => (
                <View
                  key={`${participant.id ?? participant.name}-${index}`}
                  style={styles.participantNameItem}
                >
                  {participant.id ? (
                    <ProfileNameLink
                      name={participant.name}
                      onOpenProfile={onOpenProfile}
                      profileId={participant.id}
                      textStyle={styles.participantNameLink}
                    />
                  ) : (
                    <Text style={styles.participantNameText}>
                      {participant.name}
                    </Text>
                  )}
                  {index < participants.length - 1 && (
                    <Text style={styles.participantSeparator}> · </Text>
                  )}
                </View>
              ))}
            </View>
          </View>
          <Text style={styles.previewNotice}>
            Preview chat only — messages are not delivered to other devices.
          </Text>

          {messages.length ? (
            messages.map((message) => {
              const isOwnMessage = message.authorId === activeProfileId;
              return (
                <View
                  key={message.id}
                  style={[
                    styles.messageRow,
                    isOwnMessage && styles.ownMessageRow,
                  ]}
                >
                  <View
                    style={[
                      styles.messageBubble,
                      isOwnMessage && styles.ownMessageBubble,
                    ]}
                  >
                    {!isOwnMessage && (
                      <ProfileNameLink
                        name={message.authorName}
                        onOpenProfile={onOpenProfile}
                        profileId={message.authorId}
                        textStyle={styles.messageAuthor}
                      />
                    )}
                    <Text
                      style={[
                        styles.messageText,
                        isOwnMessage && styles.ownMessageText,
                      ]}
                    >
                      {message.message}
                    </Text>
                    <Text
                      style={[
                        styles.messageTime,
                        isOwnMessage && styles.ownMessageTime,
                      ]}
                    >
                      {formatMessageTime(message.createdAt)}
                    </Text>
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyChat}>
              <Text style={styles.emptyChatTitle}>Start the conversation</Text>
              <Text style={styles.emptyChatText}>
                Share plans and questions about {event.title}.
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.composer}>
          <TextInput
            accessibilityLabel="Group chat message"
            accessibilityHint="Your message stays visible while you type. Tap Send to post it."
            multiline
            onChangeText={setDraft}
            placeholder={`Message as ${activeProfileName}`}
            placeholderTextColor="#84939F"
            style={styles.messageInput}
            value={draft}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !draft.trim() }}
            disabled={!draft.trim()}
            onPress={sendMessage}
            style={({ pressed }) => [
              styles.sendButton,
              !draft.trim() && styles.disabledButton,
              pressed && draft.trim() && styles.buttonPressed,
            ]}
          >
            <Text style={styles.sendButtonText}>Send</Text>
          </Pressable>
        </View>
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
  header: {
    paddingHorizontal: 20,
    paddingTop: 13,
    paddingBottom: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0CBE0",
  },
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 4,
  },
  backButtonText: {
    color: "#A61B5B",
    fontSize: 14,
    fontWeight: "800",
  },
  title: {
    color: "#263D52",
    fontSize: 21,
    fontWeight: "900",
    marginTop: 6,
  },
  participantSummary: {
    color: "#718294",
    fontSize: 12,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 6,
  },
  muteButton: {
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#B7EAE1",
    backgroundColor: "#D5F7F0",
    paddingHorizontal: 12,
  },
  mutedButton: {
    borderColor: "#F0BED6",
    backgroundColor: "#FFF0F6",
  },
  muteButtonText: {
    color: "#087E79",
    fontSize: 11,
    fontWeight: "900",
  },
  mutedButtonText: {
    color: "#A61B5B",
  },
  chatContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
    gap: 12,
  },
  messageList: {
    flex: 1,
  },
  participantsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 13,
    gap: 5,
  },
  cardLabel: {
    color: "#087E79",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  participantNames: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  participantNameItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  participantNameLink: {
    color: "#087E79",
    fontSize: 13,
    lineHeight: 19,
  },
  participantNameText: {
    color: "#34475A",
    fontSize: 13,
    lineHeight: 19,
  },
  participantSeparator: {
    color: "#34475A",
    fontSize: 13,
    lineHeight: 19,
  },
  previewNotice: {
    color: "#84939F",
    fontSize: 11,
    textAlign: "center",
  },
  messageRow: {
    alignItems: "flex-start",
  },
  ownMessageRow: {
    alignItems: "flex-end",
  },
  messageBubble: {
    maxWidth: "84%",
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    borderBottomLeftRadius: 5,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 4,
  },
  ownMessageBubble: {
    backgroundColor: "#087E79",
    borderBottomLeftRadius: 17,
    borderBottomRightRadius: 5,
  },
  messageAuthor: {
    color: "#087E79",
    fontSize: 11,
    fontWeight: "900",
  },
  messageText: {
    color: "#34475A",
    fontSize: 14,
    lineHeight: 20,
  },
  ownMessageText: {
    color: "#FFFFFF",
  },
  messageTime: {
    color: "#84939F",
    fontSize: 10,
    alignSelf: "flex-end",
  },
  ownMessageTime: {
    color: "#D5F7F0",
  },
  emptyChat: {
    alignItems: "center",
    paddingHorizontal: 22,
    paddingTop: 35,
    gap: 6,
  },
  emptyChatTitle: {
    color: "#263D52",
    fontSize: 16,
    fontWeight: "900",
  },
  emptyChatText: {
    color: "#718294",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  composer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: Platform.OS === "android" ? 40 : 10,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#F0CBE0",
  },
  messageInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: "#E8D9EE",
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
    color: "#263D52",
    fontSize: 14,
    textAlignVertical: "center",
  },
  sendButton: {
    minWidth: 56,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#087E79",
    paddingHorizontal: 12,
  },
  sendButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonPressed: {
    opacity: 0.8,
  },
});
