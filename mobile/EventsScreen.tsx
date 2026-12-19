import { useEffect, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  Alert,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
} from "react-native";
import { createMonthDays, dateKey, parseDateKey } from "./calendarUtils";
import { getNextOccurrence } from "./eventUtils";
import type {
  EventRsvpStatus,
  PlannedEvent,
  RepeatFrequency,
} from "./eventUtils";
import {
  ThemedPressable as Pressable,
  ThemedSafeAreaView as SafeAreaView,
  ThemedText as Text,
  ThemedTextInput as TextInput,
  ThemedView as View,
  useAppTheme,
} from "./Theme";

type EventsScreenProps = {
  events: PlannedEvent[];
  activeProfileId: string;
  activeProfileName: string;
  friends: InviteableFriend[];
  suggestedProfiles: InviteableFriend[];
  onCreateEvent: (event: PlannedEvent) => void;
  onDeleteEvent: (eventId: string) => void;
  onRespondToInvite: (eventId: string, response: EventRsvpStatus) => void;
  onBack: () => void;
};

type EventFilter = "upcoming" | "mine";
type InviteList = "friends" | "suggested";
type InviteableFriend = { id: string; name: string };

const weekDays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseEventDate(dateText: string, timeText: string) {
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText.trim());
  const timeParts = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeText.trim());
  if (!dateParts || !timeParts) return null;

  const year = Number(dateParts[1]);
  const month = Number(dateParts[2]);
  const day = Number(dateParts[3]);
  const hour = Number(timeParts[1]);
  const minute = Number(timeParts[2]);
  const date = new Date(year, month - 1, day, hour, minute);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date.getTime();
}

function formatEventDate(timestamp: number) {
  const date = new Date(timestamp);
  return `${date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  })} · ${date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

export default function EventsScreen({
  events,
  activeProfileId,
  activeProfileName,
  friends,
  suggestedProfiles,
  onCreateEvent,
  onDeleteEvent,
  onRespondToInvite,
  onBack,
}: EventsScreenProps) {
  const { darkMode } = useAppTheme();
  const [filter, setFilter] = useState<EventFilter>("upcoming");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState("");
  const [dateText, setDateText] = useState("");
  const [timeText, setTimeText] = useState("18:00");
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [showDateCalendar, setShowDateCalendar] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [location, setLocation] = useState("");
  const [cost, setCost] = useState("");
  const [details, setDetails] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [inviteesText, setInviteesText] = useState("");
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [inviteList, setInviteList] = useState<InviteList>("friends");
  const [recurrence, setRecurrence] = useState<RepeatFrequency>("none");
  const [formMessage, setFormMessage] = useState("");

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (showTimePicker) {
          setShowTimePicker(false);
        } else if (showDateCalendar) {
          setShowDateCalendar(false);
        } else if (showCreateForm) {
          setShowCreateForm(false);
          setFormMessage("");
        } else {
          onBack();
        }
        return true;
      }
    );

    return () => subscription.remove();
  }, [onBack, showCreateForm, showDateCalendar, showTimePicker]);

  const now = Date.now();
  const calendarDays = createMonthDays(calendarMonth);
  const selectedDate = parseDateKey(dateText);
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);
  const currentMonth = new Date(
    todayDate.getFullYear(),
    todayDate.getMonth(),
    1
  );
  const visibleEvents = events
    .filter(
      (event) =>
        event.createdById === activeProfileId ||
        event.inviteeIds.includes(activeProfileId)
    )
    .map((event) => ({ event, nextOccurrence: getNextOccurrence(event, now) }))
    .filter(
      (item) =>
        item.nextOccurrence !== null &&
        (filter === "upcoming" ||
          item.event.createdById === activeProfileId)
    )
    .sort(
      (first, second) =>
        (first.nextOccurrence ?? 0) - (second.nextOccurrence ?? 0)
    );
  const visibleInviteProfiles =
    inviteList === "friends" ? friends : suggestedProfiles;

  function resetForm() {
    setTitle("");
    setDateText("");
    setTimeText("18:00");
    setCalendarMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    setShowDateCalendar(false);
    setShowTimePicker(false);
    setLocation("");
    setCost("");
    setDetails("");
    setPhotoUri(null);
    setInviteesText("");
    setSelectedFriendIds([]);
    setInviteList("friends");
    setRecurrence("none");
    setFormMessage("");
  }

  function confirmDeleteEvent(event: PlannedEvent) {
    Alert.alert(
      "Delete this event?",
      "This will remove the event and any recurring dates from your preview.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => onDeleteEvent(event.id),
        },
      ]
    );
  }

  function toggleFriendInvite(profileId: string) {
    setSelectedFriendIds((currentIds) =>
      currentIds.includes(profileId)
        ? currentIds.filter((id) => id !== profileId)
        : [...currentIds, profileId]
    );
  }

  function toggleDateCalendar() {
    const dateToShow = selectedDate ?? new Date();
    setCalendarMonth(
      new Date(dateToShow.getFullYear(), dateToShow.getMonth(), 1)
    );
    setShowDateCalendar((isOpen) => !isOpen);
    setShowTimePicker(false);
  }

  function changeCalendarMonth(amount: number) {
    setCalendarMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + amount, 1)
    );
  }

  function selectEventDate(date: Date) {
    setDateText(dateKey(date));
    setShowDateCalendar(false);
    setFormMessage("");
  }

  function getTimePickerValue() {
    const value = new Date(selectedDate ?? new Date());
    const timeParts = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeText);
    value.setHours(
      timeParts ? Number(timeParts[1]) : 18,
      timeParts ? Number(timeParts[2]) : 0,
      0,
      0
    );
    return value;
  }

  function handleTimeChange(event: { type: string }, value?: Date) {
    if (Platform.OS === "android") {
      setShowTimePicker(false);
    }

    if (event.type === "set" && value) {
      setTimeText(
        `${String(value.getHours()).padStart(2, "0")}:${String(
          value.getMinutes()
        ).padStart(2, "0")}`
      );
    }
  }

  async function choosePhoto() {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFormMessage(
          "Allow photo access in your phone settings to add an event photo."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setPhotoUri(result.assets[0].uri);
        setFormMessage("");
      }
    } catch (error) {
      setFormMessage(
        error instanceof Error
          ? `Could not open your photo library: ${error.message}`
          : "Could not open your photo library."
      );
    }
  }

  function createEvent() {
    const trimmedTitle = title.trim();
    const startsAt = parseEventDate(dateText, timeText);

    if (!trimmedTitle) {
      setFormMessage("Add a name for your event.");
      return;
    }

    if (startsAt === null) {
      setFormMessage("Enter a real date as YYYY-MM-DD and a time as HH:MM.");
      return;
    }

    if (startsAt <= Date.now()) {
      setFormMessage("Choose a date and time in the future.");
      return;
    }

    const inviteProfiles = [...friends, ...suggestedProfiles];
    const selectedProfiles = inviteProfiles.filter((profile) =>
      selectedFriendIds.includes(profile.id)
    );
    const manualInvitees = inviteesText
      .split(",")
      .map((invitee) => invitee.trim())
      .filter(Boolean);
    const allInvitees = [
      ...selectedProfiles.map((profile) => profile.name),
      ...manualInvitees,
    ];
    const invitees = Array.from(new Set(allInvitees));
    const responses: Record<string, EventRsvpStatus> = {};
    selectedProfiles.forEach((profile) => {
      responses[profile.id] = "pending";
    });

    onCreateEvent({
      id: `${Date.now()}`,
      title: trimmedTitle,
      createdById: activeProfileId,
      createdByName: activeProfileName,
      startsAt,
      location: location.trim(),
      cost: cost.trim(),
      details: details.trim(),
      photoUri,
      invitees,
      inviteeIds: selectedProfiles.map((profile) => profile.id),
      responses,
      recurrence,
    });
    resetForm();
    setFilter("upcoming");
    setShowCreateForm(false);
  }

  function openCreateForm() {
    resetForm();
    setShowCreateForm(true);
  }

  function handleBackPress() {
    if (showTimePicker) {
      setShowTimePicker(false);
    } else if (showDateCalendar) {
      setShowDateCalendar(false);
    } else if (showCreateForm) {
      setShowCreateForm(false);
      setFormMessage("");
    } else {
      onBack();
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
            onPress={handleBackPress}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>
              {showCreateForm ? "‹  Events" : "‹  Home"}
            </Text>
          </Pressable>

          <View style={styles.brandPill}>
            <View style={styles.brandDot} />
            <Text style={styles.brandName}>Gather</Text>
          </View>

          <Text style={styles.profileContext}>
            Previewing as {activeProfileName}
          </Text>
          <Text style={styles.eyebrow}>MAKE A PLAN</Text>
          <Text style={styles.title}>
            {showCreateForm ? "Create an event" : "Events"}
          </Text>
          <Text style={styles.subtitle}>
            {showCreateForm
              ? "Add the details and choose who to invite. This preview keeps everything on this device."
              : "See what’s coming up, from soonest to furthest away."}
          </Text>

          {showCreateForm ? (
            <View style={styles.formCard}>
              <Text style={styles.fieldLabel}>Event photo (optional)</Text>
              {photoUri ? (
                <View style={styles.photoPreviewContainer}>
                  <Image
                    accessibilityLabel="Selected event photo"
                    source={{ uri: photoUri }}
                    style={styles.photoPreview}
                  />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setPhotoUri(null)}
                    style={styles.removePhotoButton}
                  >
                    <Text style={styles.removePhotoText}>Remove photo</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={choosePhoto}
                  style={styles.photoButton}
                >
                  <Text style={styles.photoButtonText}>＋ Add a photo</Text>
                </Pressable>
              )}

              <Text style={styles.fieldLabel}>Event name</Text>
              <TextInput
                accessibilityLabel="Event name"
                onChangeText={setTitle}
                placeholder="e.g. Family dinner"
                placeholderTextColor="#84939F"
                returnKeyType="next"
                style={styles.input}
                value={title}
              />

              <Text style={styles.fieldLabel}>Date</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  selectedDate
                    ? `Event date, ${selectedDate.toLocaleDateString()}`
                    : "Choose event date"
                }
                accessibilityState={{ expanded: showDateCalendar }}
                onPress={toggleDateCalendar}
                style={styles.pickerButton}
              >
                <Text
                  style={[
                    styles.pickerButtonText,
                    !selectedDate && styles.pickerPlaceholder,
                  ]}
                >
                  {selectedDate
                    ? selectedDate.toLocaleDateString(undefined, {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "Tap to choose a date"}
                </Text>
                <Text style={styles.pickerIcon}>▦</Text>
              </Pressable>

              {showDateCalendar && (
                <View style={styles.miniCalendar}>
                  <View style={styles.miniCalendarHeader}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Previous calendar month"
                      disabled={
                        calendarMonth.getFullYear() === currentMonth.getFullYear() &&
                        calendarMonth.getMonth() === currentMonth.getMonth()
                      }
                      onPress={() => changeCalendarMonth(-1)}
                      style={styles.miniCalendarArrow}
                    >
                      <Text style={styles.miniCalendarArrowText}>‹</Text>
                    </Pressable>
                    <Text accessibilityLiveRegion="polite" style={styles.miniCalendarTitle}>
                      {calendarMonth.toLocaleDateString(undefined, {
                        month: "long",
                        year: "numeric",
                      })}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Next calendar month"
                      onPress={() => changeCalendarMonth(1)}
                      style={styles.miniCalendarArrow}
                    >
                      <Text style={styles.miniCalendarArrowText}>›</Text>
                    </Pressable>
                  </View>
                  <View style={styles.miniCalendarGrid}>
                    {weekDays.map((day) => (
                      <Text key={day} style={styles.miniWeekDay}>
                        {day}
                      </Text>
                    ))}
                    {calendarDays.map((date) => {
                      const key = dateKey(date);
                      const isSelected = key === dateText;
                      const isCurrentMonth =
                        date.getMonth() === calendarMonth.getMonth();
                      const dateStart = new Date(date);
                      dateStart.setHours(0, 0, 0, 0);
                      const isPast = dateStart < todayDate;

                      return (
                        <Pressable
                          key={key}
                          accessibilityRole="button"
                          accessibilityLabel={date.toLocaleDateString(undefined, {
                            weekday: "long",
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                          })}
                          accessibilityState={{
                            selected: isSelected,
                            disabled: isPast,
                          }}
                          disabled={isPast}
                          onPress={() => selectEventDate(date)}
                          style={[
                            styles.miniCalendarDay,
                            isSelected && styles.miniCalendarDaySelected,
                            !isCurrentMonth && styles.miniCalendarOutsideDay,
                            isPast && styles.miniCalendarPastDay,
                          ]}
                        >
                          <Text
                            style={[
                              styles.miniCalendarDayText,
                              isSelected && styles.miniCalendarSelectedText,
                              (!isCurrentMonth || isPast) &&
                                styles.miniCalendarMutedText,
                            ]}
                          >
                            {date.getDate()}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.calendarHint}>
                    Choose a date today or later.
                  </Text>
                </View>
              )}

              <Text style={styles.fieldLabel}>Time</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showTimePicker }}
                onPress={() => {
                  setShowTimePicker((isOpen) => !isOpen);
                  setShowDateCalendar(false);
                }}
                style={styles.pickerButton}
              >
                <Text style={styles.pickerButtonText}>
                  {getTimePickerValue().toLocaleTimeString(undefined, {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </Text>
                <Text style={styles.pickerIcon}>◷</Text>
              </Pressable>
              {showTimePicker && (
                <View style={styles.timePicker}>
                  <DateTimePicker
                    value={getTimePickerValue()}
                    mode="time"
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    onChange={handleTimeChange}
                  />
                  {Platform.OS === "ios" && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setShowTimePicker(false)}
                      style={styles.pickerDoneButton}
                    >
                      <Text style={styles.pickerDoneText}>Done</Text>
                    </Pressable>
                  )}
                </View>
              )}

              <Text style={styles.fieldLabel}>Repeat</Text>
              <View style={styles.repeatOptions}>
                {(
                  [
                    ["none", "Does not repeat"],
                    ["weekly", "Every week"],
                    ["monthly", "Every month"],
                    ["yearly", "Every year"],
                  ] as [RepeatFrequency, string][]
                ).map(([value, label]) => (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: recurrence === value }}
                    onPress={() => setRecurrence(value)}
                    style={[
                      styles.repeatOption,
                      recurrence === value && styles.repeatOptionSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.repeatOptionText,
                        recurrence === value && styles.repeatOptionTextSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Location (optional)</Text>
              <TextInput
                accessibilityLabel="Event location, optional"
                onChangeText={setLocation}
                placeholder="Where are you meeting?"
                placeholderTextColor="#84939F"
                returnKeyType="next"
                style={styles.input}
                value={location}
              />

              <Text style={styles.fieldLabel}>Estimated cost (optional)</Text>
              <TextInput
                accessibilityLabel="Estimated cost, optional"
                onChangeText={setCost}
                placeholder="e.g. $25 per person"
                placeholderTextColor="#84939F"
                returnKeyType="next"
                style={styles.input}
                value={cost}
              />

              <Text style={styles.fieldLabel}>More details (optional)</Text>
              <TextInput
                accessibilityLabel="More event details, optional"
                multiline
                onChangeText={setDetails}
                placeholder="Anything guests should know?"
                placeholderTextColor="#84939F"
                style={[styles.input, styles.detailsInput]}
                textAlignVertical="top"
                value={details}
              />

              <Text style={styles.fieldLabel}>Invite people (optional)</Text>
              <View style={styles.inviteTabs}>
                {(
                  [
                    ["friends", "My friends"],
                    ["suggested", "Suggested"],
                  ] as [InviteList, string][]
                ).map(([list, label]) => (
                  <Pressable
                    key={list}
                    accessibilityRole="button"
                    accessibilityState={{ selected: inviteList === list }}
                    onPress={() => setInviteList(list)}
                    style={[
                      styles.inviteTab,
                      inviteList === list && styles.inviteTabSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.inviteTabText,
                        inviteList === list && styles.inviteTabTextSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.inviteeSectionLabel}>
                {inviteList === "friends"
                  ? "Select friends to invite"
                  : "Select suggested profiles"}
              </Text>
              {visibleInviteProfiles.length > 0 ? (
                <View style={styles.inviteeList}>
                  {visibleInviteProfiles.map((profile) => {
                    const selected = selectedFriendIds.includes(profile.id);
                    return (
                      <Pressable
                        key={profile.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        onPress={() => toggleFriendInvite(profile.id)}
                        style={({ pressed }) => [
                          styles.inviteeOption,
                          pressed && styles.buttonPressed,
                        ]}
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
                </View>
              ) : (
                <View style={styles.friendPlaceholder}>
                  <Text style={styles.friendPlaceholderTitle}>
                    {inviteList === "friends"
                      ? "No friends to invite yet"
                      : "No suggested profiles available"}
                  </Text>
                  <Text style={styles.friendPlaceholderText}>
                    Add a sample friend in Social, or enter a name or email
                    address below.
                  </Text>
                </View>
              )}
              <Text style={styles.manualInviteLabel}>
                Or add names or emails (optional)
              </Text>
              <TextInput
                accessibilityLabel="People to invite, optional"
                autoCapitalize="none"
                onChangeText={setInviteesText}
                placeholder="Names or emails, separated by commas"
                placeholderTextColor="#84939F"
                style={styles.input}
                value={inviteesText}
              />
              <Text style={styles.inlineNote}>
                Invitations are preview-only. No messages are sent.
              </Text>

              {!!formMessage && (
                <Text accessibilityLiveRegion="polite" style={styles.formMessage}>
                  {formMessage}
                </Text>
              )}

              <Pressable
                accessibilityRole="button"
                onPress={createEvent}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  {selectedFriendIds.length || inviteesText.trim()
                    ? "Create event & invite"
                    : "Create event"}
                </Text>
              </Pressable>
              <Text style={styles.formNote}>
                Preview only: your event, calendar marker, and in-app
                notification stay in memory until the app restarts.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.actionRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={openCreateForm}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    styles.createButton,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>＋ Create event</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === "mine" }}
                  onPress={() =>
                    setFilter((current) =>
                      current === "mine" ? "upcoming" : "mine"
                    )
                  }
                  style={[
                    styles.myEventsButton,
                    filter === "mine" && styles.myEventsButtonSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.myEventsButtonText,
                      filter === "mine" && styles.myEventsButtonTextSelected,
                    ]}
                  >
                    {filter === "mine" ? "My events ✓" : "My events"}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.listHeading}>
                <Text style={styles.listTitle}>
                  {filter === "mine" ? "Created by you" : "Coming up"}
                </Text>
                <Text style={styles.listHint}>
                  {visibleEvents.length}{" "}
                  {visibleEvents.length === 1 ? "event" : "events"}
                </Text>
              </View>

              {visibleEvents.length > 0 ? (
                <View style={styles.eventList}>
                  {visibleEvents.map(({ event, nextOccurrence }) => (
                    <View key={event.id} style={styles.eventCard}>
                      {!!event.photoUri && (
                        <Image
                          accessibilityLabel={`${event.title} event photo`}
                          source={{ uri: event.photoUri }}
                          style={styles.eventPhoto}
                        />
                      )}
                      <View style={styles.eventRow}>
                        <View style={styles.eventDatePill}>
                          <Text style={styles.eventDateText}>
                            {new Date(nextOccurrence ?? event.startsAt).getDate()}
                          </Text>
                          <Text style={styles.eventMonthText}>
                            {new Date(nextOccurrence ?? event.startsAt).toLocaleDateString(
                              undefined,
                              { month: "short" }
                            )}
                          </Text>
                        </View>
                        <View style={styles.eventCopy}>
                          <Text style={styles.eventTitle}>{event.title}</Text>
                          <Text style={styles.eventTime}>
                            {formatEventDate(nextOccurrence ?? event.startsAt)}
                          </Text>
                          {!!event.location && (
                            <Text style={styles.eventDetail}>
                              {event.location}
                            </Text>
                          )}
                          {!!event.cost && (
                            <Text style={styles.eventDetail}>
                              Estimated cost: {event.cost}
                            </Text>
                          )}
                          {!!event.details && (
                            <Text style={styles.eventDetail}>
                              {event.details}
                            </Text>
                          )}
                          {event.recurrence !== "none" && (
                            <Text style={styles.eventDetail}>
                              Repeats{" "}
                              {event.recurrence === "weekly"
                                ? "every week"
                                : event.recurrence === "monthly"
                                  ? "every month"
                                  : "every year"}
                            </Text>
                          )}
                          {event.invitees.length > 0 && (
                            <Text style={styles.eventDetail}>
                              Invited: {event.invitees.slice(0, 2).join(", ")}
                              {event.invitees.length > 2
                                ? `, +${event.invitees.length - 2} more`
                                : ""}
                            </Text>
                          )}
                          {event.createdById === activeProfileId ? (
                            <>
                              <Text style={styles.createdLabel}>MY EVENT</Text>
                              <Pressable
                                accessibilityLabel={`Delete ${event.title}`}
                                accessibilityRole="button"
                                onPress={() => confirmDeleteEvent(event)}
                                style={({ pressed }) => [
                                  styles.deleteEventButton,
                                  pressed && styles.buttonPressed,
                                ]}
                              >
                                <Text style={styles.deleteEventButtonText}>
                                  Delete event
                                </Text>
                              </Pressable>
                            </>
                          ) : (
                            <>
                              <Text style={styles.eventDetail}>
                                Invited by {event.createdByName}
                              </Text>
                              <Text style={styles.createdLabel}>
                                {event.responses[activeProfileId] === "accepted"
                                  ? "ACCEPTED"
                                  : event.responses[activeProfileId] ===
                                      "declined"
                                    ? "DECLINED"
                                    : "INVITATION"}
                              </Text>
                              <View style={styles.rsvpActions}>
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={`Accept invitation to ${event.title}`}
                                  onPress={() =>
                                    onRespondToInvite(event.id, "accepted")
                                  }
                                  style={({ pressed }) => [
                                    styles.acceptInviteButton,
                                    pressed && styles.buttonPressed,
                                  ]}
                                >
                                  <Text style={styles.acceptInviteText}>
                                    {event.responses[activeProfileId] ===
                                    "accepted"
                                      ? "Going ✓"
                                      : "Accept invite"}
                                  </Text>
                                </Pressable>
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={`Decline invitation to ${event.title}`}
                                  onPress={() =>
                                    onRespondToInvite(event.id, "declined")
                                  }
                                  style={({ pressed }) => [
                                    styles.declineInviteButton,
                                    pressed && styles.buttonPressed,
                                  ]}
                                >
                                  <Text style={styles.declineInviteText}>
                                    Decline
                                  </Text>
                                </Pressable>
                              </View>
                            </>
                          )}
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.emptyCard}>
                  <View style={styles.emptyIcon}>
                    <Text style={styles.emptyIconText}>
                      {filter === "mine" ? "＋" : "♡"}
                    </Text>
                  </View>
                  <Text style={styles.emptyTitle}>
                    {filter === "mine"
                      ? "Your events will appear here"
                      : "Nothing planned just yet"}
                  </Text>
                  <Text style={styles.emptyDescription}>
                    {filter === "mine"
                      ? "Create an event and it will show up in this list."
                      : "Events you create or are invited to will be sorted here by date."}
                  </Text>
                </View>
              )}
              <Text style={styles.previewNote}>
                Events are a preview and aren’t saved or shared yet.
              </Text>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#83E0D6",
  },
  keyboardArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 22,
    paddingVertical: 26,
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
    marginBottom: 18,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 22,
  },
  primaryButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 19,
    paddingHorizontal: 17,
  },
  createButton: {
    flex: 1,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  myEventsButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2539A",
    borderRadius: 19,
    paddingHorizontal: 15,
  },
  myEventsButtonSelected: {
    backgroundColor: "#FFE1EF",
  },
  myEventsButtonText: {
    color: "#C21868",
    fontSize: 14,
    fontWeight: "800",
  },
  myEventsButtonTextSelected: {
    color: "#A41458",
  },
  pickerButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 16,
    paddingHorizontal: 14,
    marginBottom: 15,
  },
  pickerButtonText: {
    color: "#263D52",
    fontSize: 15,
    fontWeight: "600",
  },
  pickerPlaceholder: {
    color: "#84939F",
    fontWeight: "400",
  },
  pickerIcon: {
    color: "#087E79",
    fontSize: 21,
    fontWeight: "700",
  },
  miniCalendar: {
    backgroundColor: "#FFFAFD",
    borderWidth: 1,
    borderColor: "#F0BED6",
    borderRadius: 20,
    padding: 12,
    marginTop: -7,
    marginBottom: 17,
  },
  miniCalendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  miniCalendarArrow: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D5F7F0",
    borderRadius: 19,
  },
  miniCalendarArrowText: {
    color: "#087E79",
    fontSize: 24,
    fontWeight: "700",
  },
  miniCalendarTitle: {
    color: "#263D52",
    fontSize: 15,
    fontWeight: "800",
  },
  miniCalendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 4,
  },
  miniWeekDay: {
    width: "13%",
    color: "#5B7184",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    paddingVertical: 6,
  },
  miniCalendarDay: {
    width: "13%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
  },
  miniCalendarDaySelected: {
    backgroundColor: "#16B8AA",
  },
  miniCalendarOutsideDay: {
    opacity: 0.55,
  },
  miniCalendarPastDay: {
    backgroundColor: "#F0F0F0",
  },
  miniCalendarDayText: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "600",
  },
  miniCalendarSelectedText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  miniCalendarMutedText: {
    color: "#87959D",
  },
  calendarHint: {
    color: "#5B7184",
    fontSize: 12,
    textAlign: "center",
    marginTop: 8,
  },
  timePicker: {
    alignItems: "center",
    backgroundColor: "#FFFAFD",
    borderWidth: 1,
    borderColor: "#F0BED6",
    borderRadius: 20,
    padding: 8,
    marginTop: -7,
    marginBottom: 17,
  },
  pickerDoneButton: {
    minWidth: 90,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D5F7F0",
    borderRadius: 20,
  },
  pickerDoneText: {
    color: "#087E79",
    fontSize: 14,
    fontWeight: "800",
  },
  inviteTabs: {
    flexDirection: "row",
    backgroundColor: "#F6F1F8",
    borderRadius: 18,
    padding: 4,
    marginBottom: 10,
  },
  inviteTab: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  inviteTabSelected: {
    backgroundColor: "#FFE1EF",
  },
  inviteTabText: {
    color: "#65798A",
    fontSize: 13,
    fontWeight: "600",
  },
  inviteTabTextSelected: {
    color: "#A41458",
    fontWeight: "800",
  },
  inviteeSectionLabel: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 5,
  },
  inviteeList: {
    marginBottom: 13,
  },
  inviteeOption: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#E8DDEB",
  },
  inviteeCheckbox: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#AFC2C9",
    borderRadius: 7,
    marginRight: 10,
  },
  inviteeCheckboxSelected: {
    backgroundColor: "#087E79",
    borderColor: "#087E79",
  },
  inviteeCheckboxText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  inviteeCheckboxTextSelected: {
    color: "#FFFFFF",
  },
  inviteeName: {
    flex: 1,
    color: "#263D52",
    fontSize: 14,
    fontWeight: "600",
  },
  friendPlaceholder: {
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 16,
    padding: 13,
    marginBottom: 12,
  },
  friendPlaceholderTitle: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "700",
  },
  friendPlaceholderText: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  manualInviteLabel: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 7,
  },
  inlineNote: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 17,
    marginTop: -8,
    marginBottom: 14,
  },
  listHeading: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 11,
  },
  listTitle: {
    color: "#263D52",
    fontSize: 19,
    fontWeight: "800",
  },
  listHint: {
    color: "#54747B",
    fontSize: 13,
  },
  eventList: {
    gap: 11,
  },
  eventCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 23,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 14,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 2,
  },
  eventPhoto: {
    width: "100%",
    height: 150,
    borderRadius: 17,
    marginBottom: 13,
  },
  eventRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  eventDatePill: {
    width: 52,
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFE1EF",
    borderRadius: 17,
    marginRight: 13,
  },
  eventDateText: {
    color: "#A41458",
    fontSize: 20,
    fontWeight: "800",
  },
  eventMonthText: {
    color: "#A41458",
    fontSize: 12,
    fontWeight: "700",
  },
  eventCopy: {
    flex: 1,
  },
  eventTitle: {
    color: "#263D52",
    fontSize: 16,
    fontWeight: "800",
  },
  eventTime: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
  },
  eventDetail: {
    color: "#5B7184",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  createdLabel: {
    alignSelf: "flex-start",
    color: "#A41458",
    backgroundColor: "#FFE1EF",
    overflow: "hidden",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 8,
  },
  deleteEventButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    backgroundColor: "#FFF0F6",
    borderWidth: 1,
    borderColor: "#F0BED6",
    borderRadius: 13,
    paddingHorizontal: 12,
    marginTop: 9,
  },
  deleteEventButtonText: {
    color: "#C21868",
    fontSize: 12,
    fontWeight: "800",
  },
  rsvpActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 9,
  },
  acceptInviteButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 13,
    paddingHorizontal: 12,
  },
  acceptInviteText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  declineInviteButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 13,
    paddingHorizontal: 12,
  },
  declineInviteText: {
    color: "#A41458",
    fontSize: 12,
    fontWeight: "700",
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 24,
    marginTop: 3,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFE1EF",
    borderRadius: 22,
    marginBottom: 13,
  },
  emptyIconText: {
    color: "#C21868",
    fontSize: 27,
    fontWeight: "700",
  },
  emptyTitle: {
    color: "#263D52",
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
  emptyDescription: {
    color: "#5B7184",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 7,
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 17,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 2,
  },
  photoButton: {
    minHeight: 82,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF0F7",
    borderWidth: 1,
    borderColor: "#E2539A",
    borderStyle: "dashed",
    borderRadius: 17,
    marginBottom: 17,
  },
  photoButtonText: {
    color: "#A41458",
    fontSize: 14,
    fontWeight: "700",
  },
  photoPreviewContainer: {
    marginBottom: 17,
  },
  photoPreview: {
    width: "100%",
    height: 170,
    borderRadius: 18,
  },
  removePhotoButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
  },
  removePhotoText: {
    color: "#B81362",
    fontSize: 13,
    fontWeight: "700",
  },
  fieldLabel: {
    color: "#34475A",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 7,
  },
  input: {
    minHeight: 48,
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 15,
    paddingHorizontal: 13,
    color: "#263D52",
    fontSize: 15,
    marginBottom: 15,
  },
  detailsInput: {
    minHeight: 82,
    paddingTop: 12,
  },
  repeatOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 17,
  },
  repeatOption: {
    minHeight: 39,
    justifyContent: "center",
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 18,
    paddingHorizontal: 12,
  },
  repeatOptionSelected: {
    backgroundColor: "#D5F7F0",
    borderColor: "#16B8AA",
  },
  repeatOptionText: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "600",
  },
  repeatOptionTextSelected: {
    color: "#087E79",
    fontWeight: "800",
  },
  formMessage: {
    color: "#B81362",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  formNote: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 12,
  },
  buttonPressed: {
    opacity: 0.78,
  },
  previewNote: {
    color: "#355965",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 19,
  },
});
