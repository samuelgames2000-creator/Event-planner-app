import {
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import {
  ThemedPressable as Pressable,
  ThemedText as Text,
} from "./Theme";

type ProfileNameLinkProps = {
  profileId: string;
  name: string;
  onOpenProfile: (profileId: string) => void;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};

export default function ProfileNameLink({
  profileId,
  name,
  onOpenProfile,
  style,
  textStyle,
}: ProfileNameLinkProps) {
  return (
    <Pressable
      accessibilityLabel={`View ${name}'s profile`}
      accessibilityRole="button"
      hitSlop={3}
      onPress={() => onOpenProfile(profileId)}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      <Text style={[styles.name, textStyle]}>{name}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  name: {
    color: "#087E79",
    fontWeight: "800",
    textDecorationLine: "underline",
  },
  pressed: {
    opacity: 0.72,
  },
});
