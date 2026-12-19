import { useEffect, useState } from "react";
import { BackHandler } from "react-native";
import LoginScreen from "./LoginScreen";
import HomeScreen, {
  type AppNotification,
  type AppSection,
  initialPreviewNotifications,
} from "./HomeScreen";
import EventsScreen from "./EventsScreen";
import type { EventRsvpStatus, PlannedEvent } from "./eventUtils";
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

type Screen = "login" | "home" | "schedule" | "admin" | AppSection;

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
  const [events, setEvents] = useState<PlannedEvent[]>(() => [
    createInitialInvitation(),
  ]);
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

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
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
  }, [screen]);

  if (screen === "schedule") {
    return (
      <ScheduleScreen
        events={calendarEvents}
        activeProfileId={activeProfileId}
        activeProfileName={activeProfile.name}
        availability={activeAvailability}
        onAvailabilityChange={(update) =>
          setAvailabilityByProfile((currentSchedules) => ({
            ...currentSchedules,
            [activeProfileId]: update(
              currentSchedules[activeProfileId] ?? {}
            ),
          }))
        }
        onBack={() => setScreen("home")}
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
        onDeleteEvent={(eventId) => {
          setEvents((currentEvents) =>
            currentEvents.filter((event) => event.id !== eventId)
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
        onBack={() => setScreen("home")}
      />
    );
  }

  if (screen === "social") {
    return (
      <SocialScreen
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
        onOpenSection={setScreen}
        notifications={notifications}
        currentProfile={activeProfile}
        profiles={profiles}
        onSelectProfile={setActiveProfileId}
      />
    );
  }

  return <LoginScreen onPreviewApp={() => setScreen("home")} />;
}
