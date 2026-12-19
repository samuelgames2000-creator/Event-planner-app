import React, { createContext, useContext } from "react";
import {
  Pressable as NativePressable,
  SafeAreaView as NativeSafeAreaView,
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  View as NativeView,
  type ColorValue,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewProps,
} from "react-native";

type ThemeContextValue = {
  darkMode: boolean;
};

const ThemeContext = createContext<ThemeContextValue>({ darkMode: false });

const darkColorMap: Record<string, string> = {
  "#83E0D6": "#102D34",
  "#FFF5FA": "#102D34",
  "#FFF0F7": "#102D34",
  "#FFFFFF": "#1B343C",
  "#FBF9FC": "#233E47",
  "#D5F7F0": "#244A4C",
  "#C8F3EC": "#244A4C",
  "#DDF5F2": "#244A4C",
  "#16B8AA": "#64D9CD",
  "#087E79": "#155F5C",
  "#263D52": "#F2F7F8",
  "#34475A": "#E2ECEF",
  "#355965": "#C1D1D7",
  "#5B7184": "#B5C9D0",
  "#54747B": "#B5C9D0",
  "#718294": "#AFC2C9",
  "#77899A": "#AFC2C9",
  "#65798A": "#B5C9D0",
  "#84939F": "#9BAFB7",
  "#F0BED6": "#425862",
  "#F2D5E2": "#425862",
  "#F0CBE0": "#425862",
  "#F2D8E5": "#425862",
  "#E8DDEB": "#425862",
  "#E8D9EE": "#425862",
  "#E7DDE8": "#425862",
  "#E9DFFF": "#443B5A",
  "#FFF1BD": "#50472C",
  "#FFE1EF": "#50354A",
  "#FFD6E8": "#50354A",
  "#FFD2E7": "#50354A",
  "#FFE5F0": "#50354A",
  "#FFE5F1": "#50354A",
  "#FCE7F1": "#50354A",
  "#FFF0F6": "#50354A",
  "#A61B5B": "#FF9BC3",
  "#A41458": "#FF9BC3",
  "#B81362": "#FF9BC3",
  "#C21868": "#FF9BC3",
  "#4B6477": "#B5C9D0",
  "#7046A3": "#C6A7FF",
  "#856300": "#F2D279",
  "#C8789A": "#071B20",
  "#E2539A": "#071B20",
  "#9E7FC1": "#071B20",
  "#D8E8E7": "#425862",
  "#E2E8F0": "#334B55",
  "#F0F0F0": "#233E47",
  "#F6FBFB": "#233E47",
  "#87959D": "#9BAFB7",
  "#FFFAFD": "#1B343C",
  "#0F9F9A": "#155F5C",
  "#CBD5E1": "#425862",
  "#E5E7EB": "#425862",
  "#F6F1F8": "#2B424B",
  "#F8FAFC": "#102D34",
  "#EFF6FF": "#244A4C",
  "#D9EFED": "#425862",
};

const darkTextColorMap: Record<string, string> = {
  ...darkColorMap,
  "#FFFFFF": "#F2F7F8",
  "#087E79": "#64D9CD",
  "#0F9F9A": "#64D9CD",
};

function mapColor(
  color: ColorValue | undefined,
  darkMode: boolean,
  textColor = false
) {
  if (!darkMode || typeof color !== "string") return color;
  const colorMap = textColor ? darkTextColorMap : darkColorMap;
  return colorMap[color.toUpperCase()] ?? color;
}

type ColorStyle = {
  color?: ColorValue;
  backgroundColor?: ColorValue;
  borderColor?: ColorValue;
  borderTopColor?: ColorValue;
  borderRightColor?: ColorValue;
  borderBottomColor?: ColorValue;
  borderLeftColor?: ColorValue;
  shadowColor?: ColorValue;
};

function themeStyle<T extends ColorStyle>(
style: StyleProp<T>,
darkMode: boolean,
textColor = false
): StyleProp<T> {
  if (!darkMode) return style;

  const flattened = StyleSheet.flatten(style);
  if (!flattened) return flattened;

  const themed = { ...flattened };
  themed.color = mapColor(themed.color, darkMode, textColor);
  themed.backgroundColor = mapColor(themed.backgroundColor, darkMode);
  themed.borderColor = mapColor(themed.borderColor, darkMode);
  themed.borderTopColor = mapColor(themed.borderTopColor, darkMode);
  themed.borderRightColor = mapColor(themed.borderRightColor, darkMode);
  themed.borderBottomColor = mapColor(themed.borderBottomColor, darkMode);
  themed.borderLeftColor = mapColor(themed.borderLeftColor, darkMode);
  themed.shadowColor = mapColor(themed.shadowColor, darkMode);
  return themed as T;
}

export function ThemeProvider({
  darkMode,
  children,
}: {
  darkMode: boolean;
  children: React.ReactNode;
}) {
  return (
    <ThemeContext.Provider value={{ darkMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}

export function ThemedText(props: TextProps) {
  const { darkMode } = useAppTheme();
  return (
    <NativeText
      {...props}
      style={themeStyle(props.style, darkMode, true)}
    />
  );
}

export function ThemedView(props: ViewProps) {
  const { darkMode } = useAppTheme();
  return <NativeView {...props} style={themeStyle(props.style, darkMode)} />;
}

export function ThemedSafeAreaView(props: ViewProps) {
  const { darkMode } = useAppTheme();
  return (
    <NativeSafeAreaView
      {...props}
      style={themeStyle(props.style, darkMode)}
    />
  );
}

export function ThemedTextInput(props: TextInputProps) {
  const { darkMode } = useAppTheme();
  return (
    <NativeTextInput
      {...props}
      placeholderTextColor={mapColor(
        props.placeholderTextColor,
        darkMode,
        true
      )}
      selectionColor={darkMode ? "#64D9CD" : props.selectionColor}
      style={themeStyle(props.style, darkMode, true)}
    />
  );
}

export function ThemedPressable({ style, ...props }: PressableProps) {
  const { darkMode } = useAppTheme();
  const themedStyle: PressableProps["style"] =
    typeof style === "function"
      ? (state) => themeStyle(style(state), darkMode)
      : themeStyle(style, darkMode);
  return <NativePressable {...props} style={themedStyle} />;
}
