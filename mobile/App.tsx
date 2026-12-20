import { useEffect, useState } from "react";
import { BackHandler } from "react-native";
import { dateKey, parseDateKey } from "./calendarUtils";
import {
  getAvailabilityForDate,
  type AvailabilityRule,
} from "./availabilityRules";
import LoginScreen from "./LoginScreen";
import HomeScreen, {
  type AppNotification,
  type AppSection,
  initialPreviewNotifications,
} from "./HomeScreen";
import EventsScreen from "./EventsScreen";
import type {
  AvailabilityPollDayResponse,
  AvailabilityRequest,
  EventChatMessage,
  EventRsvpStatus,
  EventUpdate,
  PlannedEvent,
} from "./eventUtils";
import EventDetailsScreen from "./EventDetailsScreen";
import EventGroupChatScreen from "./EventGroupChatScreen";
import ProfileScreen from "./ProfileScreen";
import SocialScreen, {
  initialFriendIdsByProfile,
  initialIncomingRequestIdsByProfile,
  localPreviewProfile,
  sampleSocialProfiles,
  type SocialProfile,
} from "./SocialScreen";
import ScheduleScreen, {
  type ScheduleAvailability,
} from "./ScheduleScreen";
import SettingsScreen from "./SettingsScreen";
import AdminProfilesScreen from "./AdminProfilesScreen";
import { initialDemoProfiles, type DemoProfile } from "./adminProfiles";
import { ThemeProvider } from "./Theme";

type Screen =
  | "login"
  | "home"
  | "schedule"
  | "admin"
  | "event-details"
  | "event-chat"
  | "profile"
  | AppSection;

type ProfileDetails = {
  bio: string;
  photoUri: string | null;
};

function addProfileListItem(
  lists: Record<string, string[]>,
  profileId: string,
  itemId: string
) {
  const items = lists[profileId] ?? [];
  return items.includes(itemId)
    ? lists
    : { ...lists, [profileId]: [...items, itemId] };
}

function removeProfileListItem(
  lists: Record<string, string[]>,
  profileId: string,
  itemId: string
) {
  return {
    ...lists,
    [profileId]: (lists[profileId] ?? []).filter((id) => id !== itemId),
  };
}

function addExistingScheduleAvailability(
  request: AvailabilityRequest,
  schedules: Record<string, ScheduleAvailability>,
  rulesByProfile: Record<string, AvailabilityRule[]>
) {
  const start = parseDateKey(request.startDate);
  const end = parseDateKey(request.endDate);
  const dates: string[] = [];
  if (start && end && end >= start) {
    const date = new Date(start);
    while (date <= end) {
      dates.push(dateKey(date));
      date.setDate(date.getDate() + 1);
    }
  }

  const responses: AvailabilityRequest["responses"] = {};
  const savedDayCounts: Record<string, number> = {};
  request.inviteeIds.forEach((inviteeId) => {
    const days: AvailabilityRequest["responses"][string] = {};
    dates.forEach((date) => {
      const scheduleDay = getAvailabilityForDate(
        date,
        schedules[inviteeId] ?? {},
        rulesByProfile[inviteeId] ?? []
      );
      if (!scheduleDay) return;
      const morning = scheduleDay.morning ?? "unset";
      const afternoon = scheduleDay.afternoon ?? "unset";
      if (morning === "unset" && afternoon === "unset") return;
      days[date] = { morning, afternoon };
    });
    responses[inviteeId] = days;
    savedDayCounts[inviteeId] = Object.keys(days).length;
  });
  return {
    request: { ...request, responses },
    savedDayCounts,
  };
}

function createInitialInvitation(): PlannedEvent {
  const startsAt = new Date();
  startsAt.setDate(startsAt.getDate() + 7);
  startsAt.setHours(18, 0, 0, 0);

  return {
    id: "sample-invite-movie-night",
    title: "Movie Night",
    createdById: "alex",
    createdByName: "Alex Morgan",
    startsAt: startsAt.getTime(),
    location: "Alex’s place",
    cost: "",
    details: "Bring a snack to share.",
    photoUri: null,
    invitees: ["Your profile"],
    inviteeIds: ["you"],
    responses: { you: "pending" },
    recurrence: "none",
  };
}

function createInitialAvailabilityRequest(): AvailabilityRequest {
  const start = new Date();
  start.setDate(start.getDate() + 2);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const availableDate = dateKey(start);

  return {
    id: "sample-availability-request",
    title: "Example: Dinner with friends",
    createdById: localPreviewProfile.id,
    createdByName: localPreviewProfile.name,
    startDate: availableDate,
    endDate: dateKey(end),
    inviteeIds: ["alex", "jamie"],
    invitees: ["Alex Morgan", "Jamie Taylor"],
    responses: {
      alex: {
        [availableDate]: { morning: "available", afternoon: "available" },
      },
      jamie: {
        [availableDate]: { morning: "available", afternoon: "available" },
      },
    },
  };
}

export default function App() {
  const [darkMode, setDarkMode] = useState(false);

  return (
    <ThemeProvider darkMode={darkMode}>
      <AppNavigation darkMode={darkMode} onToggleDarkMode={setDarkMode} />
    </ThemeProvider>
  );
}

function AppNavigation({
  darkMode,
  onToggleDarkMode,
}: {
  darkMode: boolean;
  onToggleDarkMode: (enabled: boolean) => void;
}) {
  const [screen, setScreen] = useState<Screen>("login");
  const [eventsReturnScreen, setEventsReturnScreen] = useState<
    "home" | "schedule"
  >("home");
  const [eventsInitialAction, setEventsInitialAction] = useState<
    "create" | "find-date" | null
  >(null);
  const [eventsInitialDate, setEventsInitialDate] = useState<string | null>(
    null
  );
  const [viewedProfileId, setViewedProfileId] = useState<string | null>(null);
  const [profileReturnScreen, setProfileReturnScreen] =
    useState<Screen>("home");
  const [profileDetailsById, setProfileDetailsById] = useState<
    Record<string, ProfileDetails>
  >({});
  const [events, setEvents] = useState<PlannedEvent[]>(() => [
    createInitialInvitation(),
  ]);
  const [availabilityRequests, setAvailabilityRequests] = useState<
    AvailabilityRequest[]
  >(() => [createInitialAvailabilityRequest()]);
  const [activeAvailabilityRequestId, setActiveAvailabilityRequestId] =
    useState<string | null>(null);
  const [scheduleInitialDate, setScheduleInitialDate] = useState<
    string | null
  >(null);
  const [focusedEventId, setFocusedEventId] = useState<string | null>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventReturnScreen, setEventReturnScreen] = useState<
    "schedule" | "events"
  >("schedule");
  const [eventUpdatesById, setEventUpdatesById] = useState<
    Record<string, EventUpdate[]>
  >({});
  const [eventChatsById, setEventChatsById] = useState<
    Record<string, EventChatMessage[]>
  >({});
  const [mutedEventChatsByProfile, setMutedEventChatsByProfile] = useState<
    Record<string, string[]>
  >({});
  const [demoProfiles, setDemoProfiles] =
    useState<DemoProfile[]>(initialDemoProfiles);
  const [activeProfileId, setActiveProfileId] = useState(
    localPreviewProfile.id
  );
  const [notificationsByProfile, setNotificationsByProfile] = useState<
    Record<string, AppNotification[]>
  >({ [localPreviewProfile.id]: initialPreviewNotifications });
  const [friendsByProfile, setFriendsByProfile] = useState(
    initialFriendIdsByProfile
  );
  const [incomingRequestIdsByProfile, setIncomingRequestIdsByProfile] =
    useState(initialIncomingRequestIdsByProfile);
  const [outgoingRequestIdsByProfile, setOutgoingRequestIdsByProfile] =
    useState<Record<string, string[]>>({});
  const [availabilityByProfile, setAvailabilityByProfile] = useState<
    Record<string, ScheduleAvailability>
  >({});
  const [availabilityNotesByProfile, setAvailabilityNotesByProfile] = useState<
    Record<string, Record<string, string>>
  >({});
  const [availabilityRulesByProfile, setAvailabilityRulesByProfile] = useState<
    Record<string, AvailabilityRule[]>
  >({});

  const profiles: SocialProfile[] = [
    localPreviewProfile,
    ...sampleSocialProfiles.map((profile) => {
      const editedProfile = demoProfiles.find(
        (demoProfile) => demoProfile.id === profile.id
      );
      return editedProfile
        ? {
            ...profile,
            name: editedProfile.name,
            email: editedProfile.email,
          }
        : profile;
    }),
  ];
  const activeProfile =
    profiles.find((profile) => profile.id === activeProfileId) ??
    localPreviewProfile;
  const profilePhotos = profiles.reduce<Record<string, string | null>>(
    (photos, profile) => {
      photos[profile.id] =
        profileDetailsById[profile.id]?.photoUri ?? null;
      return photos;
    },
    {}
  );
  const viewedProfile =
    profiles.find((profile) => profile.id === viewedProfileId) ?? null;
  const activeAvailabilityRequest =
    availabilityRequests.find(
      (request) => request.id === activeAvailabilityRequestId
    ) ?? null;
  const getProfilesById = (ids: string[]) =>
    ids
      .map((id) => profiles.find((profile) => profile.id === id))
      .filter((profile): profile is SocialProfile => profile !== undefined);
  const activeFriendIds = friendsByProfile[activeProfileId] ?? [];
  const friends = getProfilesById(activeFriendIds);
  const incomingRequests = getProfilesById(
    incomingRequestIdsByProfile[activeProfileId] ?? []
  );
  const outgoingRequests =
    outgoingRequestIdsByProfile[activeProfileId] ?? [];
  const suggestedProfiles = profiles.filter(
    (profile) =>
      profile.id !== activeProfileId && !activeFriendIds.includes(profile.id)
  );
  const notifications = notificationsByProfile[activeProfileId] ?? [];
  const activeAvailability = availabilityByProfile[activeProfileId] ?? {};
  const calendarEvents = events.filter(
    (event) =>
      event.createdById === activeProfileId ||
      (event.inviteeIds.includes(activeProfileId) &&
        event.responses[activeProfileId] !== "declined")
  );
  const focusedEvent =
    events.find((event) => event.id === focusedEventId) ?? null;
  const editingEvent =
    events.find((event) => event.id === editingEventId) ?? null;

  function openProfile(profileId: string, selectedDate?: string) {
    if (!profiles.some((profile) => profile.id === profileId)) return;
    if (screen === "schedule" && selectedDate) {
      setScheduleInitialDate(selectedDate);
    }
    setViewedProfileId(profileId);
    setProfileReturnScreen(screen);
    setScreen("profile");
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (screen === "profile") {
          setScreen(profileReturnScreen);
          return true;
        }

        if (screen === "event-chat") {
          setScreen("event-details");
          return true;
        }

        if (screen === "event-details") {
          setScreen(eventReturnScreen);
          return true;
        }

        if (screen === "schedule" && activeAvailabilityRequestId) {
          setActiveAvailabilityRequestId(null);
          setScheduleInitialDate(null);
          setScreen("events");
          return true;
        }

        if (
          screen === "events" ||
          screen === "social" ||
          screen === "settings" ||
          screen === "admin"
        ) {
          return false;
        }

        if (screen === "login") {
          return false;
        }

        if (screen === "home") {
          setScreen("login");
        } else {
          setScreen("home");
        }

        return true;
      }
    );

    return () => subscription.remove();
  }, [
    activeAvailabilityRequestId,
    eventReturnScreen,
    profileReturnScreen,
    screen,
  ]);

  function respondToAvailabilityRequest(
    requestId: string,
    date: string,
    response: AvailabilityPollDayResponse
  ) {
    const request = availabilityRequests.find(
      (item) => item.id === requestId
    );
    if (
      !request ||
      request.createdById === activeProfileId ||
      !request.inviteeIds.includes(activeProfileId) ||
      date < request.startDate ||
      date > request.endDate
    ) {
      return;
    }

    const { note, ...availabilityUpdate } = response;
    setAvailabilityRequests((currentRequests) =>
      currentRequests.map((item) =>
        item.id === requestId
          ? {
              ...item,
              responses: {
                ...item.responses,
                [activeProfileId]: {
                  ...(item.responses[activeProfileId] ?? {}),
                  [date]: {
                    ...(item.responses[activeProfileId]?.[date] ?? {}),
                    ...response,
                  },
                },
              },
            }
          : item
      )
    );
    setAvailabilityByProfile((currentSchedules) => ({
      ...currentSchedules,
      [activeProfileId]: {
        ...(currentSchedules[activeProfileId] ?? {}),
        [date]: {
          ...(currentSchedules[activeProfileId]?.[date] ?? {
            morning: "unset",
            afternoon: "unset",
          }),
          ...availabilityUpdate,
        },
      },
    }));
    if (note !== undefined) {
      setAvailabilityNotesByProfile((currentNotes) => ({
        ...currentNotes,
        [activeProfileId]: {
          ...(currentNotes[activeProfileId] ?? {}),
          [date]: note,
        },
      }));
    }

    const responseNotification: AppNotification = {
      id: `availability-response-${requestId}-${activeProfileId}`,
      availabilityRequestId: requestId,
      icon: "✓",
      title: "Availability updated",
      description: `${activeProfile.name} responded for ${request.title}.`,
      time: "Just now",
      tint: "#D5F7F0",
      iconColor: "#087E79",
    };
    setNotificationsByProfile((currentNotifications) => ({
      ...currentNotifications,
      [request.createdById]: [
        responseNotification,
        ...(currentNotifications[request.createdById] ?? []).filter(
          (item) => item.id !== responseNotification.id
        ),
      ],
    }));
  }

  if (screen === "profile" && viewedProfile) {
    const profileDetails = profileDetailsById[viewedProfile.id];
    return (
      <ProfileScreen
        profile={viewedProfile}
        bio={profileDetails?.bio ?? viewedProfile.note}
        photoUri={profileDetails?.photoUri ?? null}
        isOwnProfile={viewedProfile.id === activeProfileId}
        availability={availabilityByProfile[viewedProfile.id] ?? {}}
        availabilityRules={
          availabilityRulesByProfile[viewedProfile.id] ?? []
        }
        onBack={() => setScreen(profileReturnScreen)}
        onSaveProfile={(profileId, bio, photoUri) =>
          setProfileDetailsById((currentDetails) => ({
            ...currentDetails,
            [profileId]: { bio, photoUri },
          }))
        }
      />
    );
  }

  if (screen === "schedule") {
    return (
      <ScheduleScreen
        events={calendarEvents}
        profilePhotos={profilePhotos}
        onOpenProfile={(profileId, date) => openProfile(profileId, date)}
        onCreateEventForDate={(date) => {
          setEventsReturnScreen("schedule");
          setEventsInitialAction("create");
          setEventsInitialDate(date);
          setScheduleInitialDate(date);
          setFocusedEventId(null);
          setScreen("events");
        }}
        onFindDate={(date) => {
          setEventsReturnScreen("schedule");
          setEventsInitialAction("find-date");
          setEventsInitialDate(null);
          setScheduleInitialDate(date);
          setFocusedEventId(null);
          setScreen("events");
        }}
        onOpenEvent={(eventId) => {
          setFocusedEventId(eventId);
          setEventReturnScreen("schedule");
          setScreen("event-details");
        }}
        activeProfileId={activeProfileId}
        activeProfileName={activeProfile.name}
        availability={activeAvailability}
        availabilityRules={availabilityRulesByProfile[activeProfileId] ?? []}
        availabilityNotes={availabilityNotesByProfile[activeProfileId] ?? {}}
        onSaveAvailabilityRule={(rule) =>
          setAvailabilityRulesByProfile((currentRules) => {
            const profileRules = currentRules[activeProfileId] ?? [];
            const isEditing = profileRules.some(
              (currentRule) => currentRule.id === rule.id
            );
            return {
              ...currentRules,
              [activeProfileId]: isEditing
                ? profileRules.map((currentRule) =>
                    currentRule.id === rule.id ? rule : currentRule
                  )
                : [...profileRules, rule],
            };
          })
        }
        onDeleteAvailabilityRule={(ruleId) =>
          setAvailabilityRulesByProfile((currentRules) => ({
            ...currentRules,
            [activeProfileId]: (
              currentRules[activeProfileId] ?? []
            ).filter((rule) => rule.id !== ruleId),
          }))
        }
        onSaveAvailabilityNote={(date, note) =>
          setAvailabilityNotesByProfile((currentNotes) => ({
            ...currentNotes,
            [activeProfileId]: {
              ...(currentNotes[activeProfileId] ?? {}),
              [date]: note,
            },
          }))
        }
        onAvailabilityChange={(update) =>
          setAvailabilityByProfile((currentSchedules) => ({
            ...currentSchedules,
            [activeProfileId]: update(
              currentSchedules[activeProfileId] ?? {}
            ),
          }))
        }
        availabilityRequest={activeAvailabilityRequest}
        initialSelectedDate={scheduleInitialDate}
        onRespondToAvailabilityRequest={respondToAvailabilityRequest}
        onBack={() => {
          if (activeAvailabilityRequestId) {
            setActiveAvailabilityRequestId(null);
            setScheduleInitialDate(null);
            setScreen("events");
          } else {
            setScreen("home");
          }
        }}
      />
    );
  }

  if (screen === "event-details" && focusedEvent) {
    return (
      <EventDetailsScreen
        event={focusedEvent}
        onOpenProfile={openProfile}
        activeProfileId={activeProfileId}
        activeProfileName={activeProfile.name}
        updates={eventUpdatesById[focusedEvent.id] ?? []}
        inviteableProfiles={[...friends, ...suggestedProfiles]}
        onBack={() => setScreen(eventReturnScreen)}
        onEditEvent={() => {
          if (focusedEvent.createdById !== activeProfileId) return;
          setEditingEventId(focusedEvent.id);
          setScreen("events");
        }}
        onOpenGroupChat={() => setScreen("event-chat")}
        onAddInvitees={(inviteeIds) => {
          if (focusedEvent.createdById !== activeProfileId) return;
          const newProfiles = profiles.filter(
            (profile) =>
              inviteeIds.includes(profile.id) &&
              !focusedEvent.inviteeIds.includes(profile.id)
          );
          if (!newProfiles.length) return;
          const inviteesBeforeManual = focusedEvent.invitees.slice(
            0,
            focusedEvent.inviteeIds.length
          );
          const manualInvitees = focusedEvent.invitees.slice(
            focusedEvent.inviteeIds.length
          );
          const newProfileNames = newProfiles.map((profile) => profile.name);
          const updatedEvent: PlannedEvent = {
            ...focusedEvent,
            inviteeIds: [
              ...focusedEvent.inviteeIds,
              ...newProfiles.map((profile) => profile.id),
            ],
            invitees: [
              ...inviteesBeforeManual,
              ...newProfileNames.filter(
                (name) => !inviteesBeforeManual.includes(name)
              ),
              ...manualInvitees.filter(
                (name) => !newProfileNames.includes(name)
              ),
            ],
            responses: {
              ...focusedEvent.responses,
              ...Object.fromEntries(
                newProfiles.map((profile) => [profile.id, "pending"])
              ),
            },
          };
          setEvents((currentEvents) =>
            currentEvents.map((event) =>
              event.id === focusedEvent.id ? updatedEvent : event
            )
          );
          const eventDate = new Date(updatedEvent.startsAt).toLocaleDateString(
            undefined,
            { weekday: "short", month: "short", day: "numeric" }
          );
          setNotificationsByProfile((currentNotifications) => {
            const nextNotifications = { ...currentNotifications };
            newProfiles.forEach((profile) => {
              const notification: AppNotification = {
                id: `event-invite-${updatedEvent.id}-${profile.id}`,
                eventId: updatedEvent.id,
                icon: "✉",
                title: "New event invitation",
                description: `${updatedEvent.createdByName} invited you to ${updatedEvent.title} on ${eventDate}.`,
                time: "Just now",
                tint: "#FFE1EF",
                iconColor: "#C21868",
              };
              nextNotifications[profile.id] = [
                notification,
                ...(currentNotifications[profile.id] ?? []).filter(
                  (item) => item.id !== notification.id
                ),
              ];
            });
            return nextNotifications;
          });
        }}
        onAddUpdate={(message) => {
          if (focusedEvent.createdById !== activeProfileId) return;
          const update: EventUpdate = {
            id: `event-update-${focusedEvent.id}-${Date.now()}`,
            authorId: activeProfileId,
            authorName: activeProfile.name,
            message,
            createdAt: Date.now(),
          };
          setEventUpdatesById((currentUpdates) => ({
            ...currentUpdates,
            [focusedEvent.id]: [
              update,
              ...(currentUpdates[focusedEvent.id] ?? []),
            ],
          }));
        }}
        onRemoveInvitee={(inviteeName, inviteeId) => {
          if (focusedEvent.createdById !== activeProfileId) return;
          const inviteeIndex = inviteeId
            ? focusedEvent.inviteeIds.indexOf(inviteeId)
            : focusedEvent.invitees.indexOf(inviteeName);
          if (inviteeIndex < 0) return;

          setEvents((currentEvents) =>
            currentEvents.map((event) => {
              if (event.id !== focusedEvent.id) return event;
              const responses = { ...event.responses };
              if (inviteeId) delete responses[inviteeId];
              return {
                ...event,
                invitees: event.invitees.filter(
                  (_, index) => index !== inviteeIndex
                ),
                inviteeIds: inviteeId
                  ? event.inviteeIds.filter((id) => id !== inviteeId)
                  : event.inviteeIds,
                responses,
              };
            })
          );
          if (inviteeId) {
            setNotificationsByProfile((currentNotifications) => ({
              ...currentNotifications,
              [inviteeId]: (
                currentNotifications[inviteeId] ?? []
              ).filter(
                (notification) => notification.eventId !== focusedEvent.id
              ),
            }));
          }
        }}
      />
    );
  }

  if (screen === "event-chat" && focusedEvent) {
    return (
      <EventGroupChatScreen
        event={focusedEvent}
        onOpenProfile={openProfile}
        activeProfileId={activeProfileId}
        activeProfileName={activeProfile.name}
        messages={eventChatsById[focusedEvent.id] ?? []}
        isMuted={
          mutedEventChatsByProfile[activeProfileId]?.includes(
            focusedEvent.id
          ) ?? false
        }
        onBack={() => setScreen("event-details")}
        onToggleMute={() =>
          setMutedEventChatsByProfile((currentMuted) => {
            const mutedEventIds = currentMuted[activeProfileId] ?? [];
            return {
              ...currentMuted,
              [activeProfileId]: mutedEventIds.includes(focusedEvent.id)
                ? mutedEventIds.filter((eventId) => eventId !== focusedEvent.id)
                : [...mutedEventIds, focusedEvent.id],
            };
          })
        }
        onSendMessage={(message) => {
          const chatMessage: EventChatMessage = {
            id: `event-message-${focusedEvent.id}-${Date.now()}`,
            authorId: activeProfileId,
            authorName: activeProfile.name,
            message,
            createdAt: Date.now(),
          };
          setEventChatsById((currentChats) => ({
            ...currentChats,
            [focusedEvent.id]: [
              ...(currentChats[focusedEvent.id] ?? []),
              chatMessage,
            ],
          }));
          const recipients = new Set([
            focusedEvent.createdById,
            ...focusedEvent.inviteeIds,
          ]);
          const notificationMessage =
            message.length > 100 ? `${message.slice(0, 97)}…` : message;
          setNotificationsByProfile((currentNotifications) => {
            const nextNotifications = { ...currentNotifications };
            recipients.forEach((recipientId) => {
              if (
                recipientId === activeProfileId ||
                mutedEventChatsByProfile[recipientId]?.includes(
                  focusedEvent.id
                )
              ) {
                return;
              }
              const notification: AppNotification = {
                id: `event-chat-${focusedEvent.id}-${chatMessage.id}-${recipientId}`,
                eventId: focusedEvent.id,
                eventChatId: focusedEvent.id,
                icon: "●",
                title: `New message in ${focusedEvent.title}`,
                description: `${activeProfile.name}: ${notificationMessage}`,
                time: "Just now",
                tint: "#D5F7F0",
                iconColor: "#087E79",
              };
              nextNotifications[recipientId] = [
                notification,
                ...(currentNotifications[recipientId] ?? []),
              ];
            });
            return nextNotifications;
          });
        }}
      />
    );
  }

  if (screen === "events") {
    return (
      <EventsScreen
        events={events}
        activeProfileId={activeProfileId}
        activeProfileName={activeProfile.name}
        friends={friends}
        suggestedProfiles={suggestedProfiles}
        availabilityRequests={availabilityRequests}
        focusedEventId={focusedEventId}
        editingEvent={editingEvent}
        onOpenProfile={openProfile}
        initialAction={eventsInitialAction}
        initialEventDate={eventsInitialDate}
        onOpenEvent={(eventId) => {
          setFocusedEventId(eventId);
          setEventReturnScreen("events");
          setScreen("event-details");
        }}
        onOpenAvailabilityRequest={(requestId, date) => {
          setActiveAvailabilityRequestId(requestId);
          setScheduleInitialDate(date ?? null);
          setScreen("schedule");
        }}
        onClearEventFocus={() => setFocusedEventId(null)}
        onCreateAvailabilityRequest={(request) => {
          const {
            request: requestWithAvailability,
            savedDayCounts,
          } = addExistingScheduleAvailability(
            request,
            availabilityByProfile,
            availabilityRulesByProfile
          );
          setAvailabilityRequests((currentRequests) => [
            ...currentRequests,
            requestWithAvailability,
          ]);
          const creatorNotification: AppNotification = {
            id: `availability-request-created-${requestWithAvailability.id}`,
            availabilityRequestId: requestWithAvailability.id,
            icon: "◷",
            title: "Availability request sent",
            description: `${requestWithAvailability.title} · ${requestWithAvailability.invitees.join(", ")}`,
            time: "Just now",
            tint: "#D5F7F0",
            iconColor: "#087E79",
          };
          setNotificationsByProfile((currentNotifications) => {
            const nextNotifications = {
              ...currentNotifications,
              [requestWithAvailability.createdById]: [
                creatorNotification,
                ...(currentNotifications[
                  requestWithAvailability.createdById
                ] ?? []),
              ],
            };
            requestWithAvailability.inviteeIds.forEach((inviteeId) => {
              const savedDays = savedDayCounts[inviteeId] ?? 0;
              const hasSavedAvailability = savedDays > 0;
              const inviteNotification: AppNotification = {
                id: `availability-request-${requestWithAvailability.id}-${inviteeId}`,
                availabilityRequestId: requestWithAvailability.id,
                icon: "◷",
                title: hasSavedAvailability
                  ? `Schedule checked for ${requestWithAvailability.title}`
                  : "Availability requested",
                description: hasSavedAvailability
                  ? `${requestWithAvailability.createdByName} checked your schedule for these dates. Your saved availability for ${savedDays} ${
                      savedDays === 1 ? "day is" : "days are"
                    } included—tap to review or edit it.`
                  : `${requestWithAvailability.createdByName} wants your availability for ${requestWithAvailability.title}.`,
                time: "Just now",
                tint: "#D5F7F0",
                iconColor: "#087E79",
              };
              nextNotifications[inviteeId] = [
                inviteNotification,
                ...(currentNotifications[inviteeId] ?? []),
              ];
            });
            return nextNotifications;
          });
        }}
        onRespondToInvite={(eventId, response: EventRsvpStatus) => {
          const event = events.find((item) => item.id === eventId);
          if (!event) return;

          setEvents((currentEvents) =>
            currentEvents.map((item) =>
              item.id === eventId
                ? {
                    ...item,
                    responses: {
                      ...item.responses,
                      [activeProfileId]: response,
                    },
                  }
                : item
            )
          );
          const notificationId = `rsvp-${eventId}-${activeProfileId}`;
          const responseNotification: AppNotification = {
            id: notificationId,
            eventId,
            icon: response === "accepted" ? "✓" : "×",
            title: `${activeProfile.name} ${
              response === "accepted" ? "accepted" : "declined"
            }`,
            description: `RSVP update for ${event.title}.`,
            time: "Just now",
            tint: response === "accepted" ? "#D5F7F0" : "#FFE1EF",
            iconColor: response === "accepted" ? "#087E79" : "#C21868",
          };
          setNotificationsByProfile((currentNotifications) => {
            const creatorNotifications =
              currentNotifications[event.createdById] ?? [];
            return {
              ...currentNotifications,
              [event.createdById]: [
                responseNotification,
                ...creatorNotifications.filter(
                  (item) => item.id !== notificationId
                ),
              ],
            };
          });
        }}
        onCreateEvent={(event) => {
          setEvents((currentEvents) => [...currentEvents, event]);
          const eventDate = new Date(event.startsAt).toLocaleDateString(
            undefined,
            { weekday: "short", month: "short", day: "numeric" }
          );
          const creatorNotification: AppNotification = {
            id: `event-created-${event.id}`,
            eventId: event.id,
            icon: "★",
            title: "Event created",
            description: event.invitees.length
              ? `${event.title} · Invite preview for ${event.invitees.join(", ")} · ${eventDate}`
              : `${event.title} added to your calendar for ${eventDate}.`,
            time: "Just now",
            tint: "#E9DFFF",
            iconColor: "#7046A3",
          };
          setNotificationsByProfile((currentNotifications) => {
            const nextNotifications = {
              ...currentNotifications,
              [event.createdById]: [
                creatorNotification,
                ...(currentNotifications[event.createdById] ?? []),
              ],
            };
            event.inviteeIds.forEach((inviteeId) => {
              if (inviteeId === event.createdById) return;
              const invitee = profiles.find(
                (profile) => profile.id === inviteeId
              );
              if (!invitee) return;

              const inviteNotification: AppNotification = {
                id: `event-invite-${event.id}-${inviteeId}`,
                eventId: event.id,
                icon: "✉",
                title: "New event invitation",
                description: `${event.createdByName} invited you to ${event.title} on ${eventDate}.`,
                time: "Just now",
                tint: "#FFE1EF",
                iconColor: "#C21868",
              };
              nextNotifications[inviteeId] = [
                inviteNotification,
                ...(currentNotifications[inviteeId] ?? []),
              ];
            });
            return nextNotifications;
          });
        }}
        onUpdateEvent={(updatedEvent) => {
          const previousEvent = events.find(
            (event) => event.id === updatedEvent.id
          );
          if (
            !previousEvent ||
            previousEvent.createdById !== activeProfileId ||
            updatedEvent.createdById !== activeProfileId
          ) {
            return;
          }
          setEvents((currentEvents) =>
            currentEvents.map((event) =>
              event.id === updatedEvent.id ? updatedEvent : event
            )
          );
          const removedInviteeIds = previousEvent.inviteeIds.filter(
            (inviteeId) => !updatedEvent.inviteeIds.includes(inviteeId)
          );
          const addedInviteeIds = updatedEvent.inviteeIds.filter(
            (inviteeId) => !previousEvent.inviteeIds.includes(inviteeId)
          );
          const eventDate = new Date(updatedEvent.startsAt).toLocaleDateString(
            undefined,
            { weekday: "short", month: "short", day: "numeric" }
          );
          setNotificationsByProfile((currentNotifications) => {
            const nextNotifications = { ...currentNotifications };
            removedInviteeIds.forEach((inviteeId) => {
              nextNotifications[inviteeId] = (
                currentNotifications[inviteeId] ?? []
              ).filter(
                (notification) => notification.eventId !== updatedEvent.id
              );
            });
            addedInviteeIds.forEach((inviteeId) => {
              const invitee = profiles.find(
                (profile) => profile.id === inviteeId
              );
              if (!invitee) return;
              const inviteNotification: AppNotification = {
                id: `event-invite-${updatedEvent.id}-${inviteeId}`,
                eventId: updatedEvent.id,
                icon: "✉",
                title: "New event invitation",
                description: `${updatedEvent.createdByName} invited you to ${updatedEvent.title} on ${eventDate}.`,
                time: "Just now",
                tint: "#FFE1EF",
                iconColor: "#C21868",
              };
              nextNotifications[inviteeId] = [
                inviteNotification,
                ...(nextNotifications[inviteeId] ?? []).filter(
                  (notification) => notification.id !== inviteNotification.id
                ),
              ];
            });
            return nextNotifications;
          });
          setEditingEventId(null);
          setFocusedEventId(updatedEvent.id);
          setScreen("event-details");
        }}
        onCancelEdit={() => {
          setEditingEventId(null);
          setScreen("event-details");
        }}
        onInitialActionHandled={() => {
          setEventsInitialAction(null);
          setEventsInitialDate(null);
        }}
        onDeleteEvent={(eventId) => {
          setEvents((currentEvents) =>
            currentEvents.filter((event) => event.id !== eventId)
          );
          setEventUpdatesById((currentUpdates) => {
            const nextUpdates = { ...currentUpdates };
            delete nextUpdates[eventId];
            return nextUpdates;
          });
          setEventChatsById((currentChats) => {
            const nextChats = { ...currentChats };
            delete nextChats[eventId];
            return nextChats;
          });
          setMutedEventChatsByProfile((currentMuted) =>
            Object.keys(currentMuted).reduce<Record<string, string[]>>(
              (nextMuted, profileId) => {
                nextMuted[profileId] = currentMuted[profileId].filter(
                  (mutedEventId) => mutedEventId !== eventId
                );
                return nextMuted;
              },
              {}
            )
          );
          setNotificationsByProfile((currentNotifications) =>
            Object.keys(currentNotifications).reduce<
              Record<string, AppNotification[]>
            >((nextNotifications, profileId) => {
              nextNotifications[profileId] = currentNotifications[
                profileId
              ].filter((notification) => notification.eventId !== eventId);
              return nextNotifications;
            }, {})
          );
        }}
        onBack={() => setScreen(eventsReturnScreen)}
      />
    );
  }

  if (screen === "social") {
    return (
      <SocialScreen
        onOpenProfile={openProfile}
        onBack={() => setScreen("home")}
        currentProfileId={activeProfileId}
        profiles={profiles}
        friends={friends}
        incomingRequests={incomingRequests}
        outgoingRequests={outgoingRequests}
        onAcceptRequest={(profile) => {
          setIncomingRequestIdsByProfile((currentRequests) =>
            removeProfileListItem(
              currentRequests,
              activeProfileId,
              profile.id
            )
          );
          setOutgoingRequestIdsByProfile((currentRequests) =>
            removeProfileListItem(
              currentRequests,
              profile.id,
              activeProfileId
            )
          );
          setFriendsByProfile((currentFriends) =>
            addProfileListItem(
              addProfileListItem(
                currentFriends,
                activeProfileId,
                profile.id
              ),
              profile.id,
              activeProfileId
            )
          );
        }}
        onDeclineRequest={(profileId) => {
          setIncomingRequestIdsByProfile((currentRequests) =>
            removeProfileListItem(
              currentRequests,
              activeProfileId,
              profileId
            )
          );
          setOutgoingRequestIdsByProfile((currentRequests) =>
            removeProfileListItem(
              currentRequests,
              profileId,
              activeProfileId
            )
          );
        }}
        onRemoveFriend={(profileId) => {
          setFriendsByProfile((currentFriends) =>
            removeProfileListItem(
              removeProfileListItem(
                currentFriends,
                activeProfileId,
                profileId
              ),
              profileId,
              activeProfileId
            )
          )
        }}
        onSendFriendRequest={(profileId) => {
          setOutgoingRequestIdsByProfile((currentRequests) =>
            addProfileListItem(
              currentRequests,
              activeProfileId,
              profileId
            )
          );
          setIncomingRequestIdsByProfile((currentRequests) =>
            addProfileListItem(
              currentRequests,
              profileId,
              activeProfileId
            )
          );
        }}
        onCancelFriendRequest={(profileId) => {
          setOutgoingRequestIdsByProfile((currentRequests) =>
            removeProfileListItem(
              currentRequests,
              activeProfileId,
              profileId
            )
          );
          setIncomingRequestIdsByProfile((currentRequests) =>
            removeProfileListItem(
              currentRequests,
              profileId,
              activeProfileId
            )
          );
        }}
      />
    );
  }

  if (screen === "settings") {
    return (
      <SettingsScreen
        darkMode={darkMode}
        onToggleDarkMode={onToggleDarkMode}
        onBack={() => setScreen("home")}
        onOpenAdmin={() => setScreen("admin")}
      />
    );
  }

  if (screen === "admin") {
    return (
      <AdminProfilesScreen
        profiles={demoProfiles}
        onSaveProfile={(profile) =>
          setDemoProfiles((currentProfiles) =>
            currentProfiles.map((currentProfile) =>
              currentProfile.id === profile.id ? profile : currentProfile
            )
          )
        }
        onBack={() => setScreen("settings")}
      />
    );
  }

  if (screen === "home") {
    return (
      <HomeScreen
        onOpenProfile={openProfile}
        onOpenSection={(destination) => {
          setFocusedEventId(null);
          setActiveAvailabilityRequestId(null);
          setScheduleInitialDate(null);
          setEventsReturnScreen("home");
          setEventsInitialAction(null);
          setEventsInitialDate(null);
          setScreen(destination);
        }}
        onOpenNotification={(notification) => {
          if (
            notification.availabilityRequestId &&
            availabilityRequests.some(
              (request) =>
                request.id === notification.availabilityRequestId
            )
          ) {
            setActiveAvailabilityRequestId(
              notification.availabilityRequestId
            );
            setScheduleInitialDate(null);
            setScreen("schedule");
          } else if (notification.eventChatId) {
            const event = events.find(
              (item) => item.id === notification.eventChatId
            );
            if (
              event &&
              (event.createdById === activeProfileId ||
                event.inviteeIds.includes(activeProfileId))
            ) {
              setFocusedEventId(event.id);
              setEventReturnScreen("events");
              setEventsReturnScreen("home");
              setScreen("event-chat");
            } else {
              setFocusedEventId(null);
              setScreen("events");
            }
          } else if (
            notification.eventId &&
            events.some(
              (event) =>
                event.id === notification.eventId &&
                (event.createdById === activeProfileId ||
                  event.inviteeIds.includes(activeProfileId))
            )
          ) {
            setFocusedEventId(notification.eventId);
            setEventReturnScreen("events");
            setEventsReturnScreen("home");
            setScreen("events");
          } else {
            setScreen(notification.destination ?? "schedule");
          }
        }}
        notifications={notifications}
        currentProfile={activeProfile}
        profiles={profiles}
        onSelectProfile={setActiveProfileId}
      />
    );
  }

  return <LoginScreen onPreviewApp={() => setScreen("home")} />;
}
