import { useFocusEffect } from "expo-router";
import {
  TabList,
  Tabs,
  TabSlot,
  TabTrigger,
  type TabListProps,
  type TabTriggerSlotProps,
} from "expo-router/ui";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { domainApi } from "@/api/domain";
import { mediaUrl } from "@/config/api";
import { Brand, Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { useTheme } from "@/hooks/use-theme";
import { roleName } from "@/utils/domain";

type TabName = "home" | "explore" | "profile";
type TabSymbol = SymbolViewProps["name"];

const TAB_SYMBOLS = {
  home: { ios: "house.fill", android: "home", web: "home" },
  explore: {
    ios: "stethoscope",
    android: "medical_services",
    web: "medical_services",
  },
  profile: {
    ios: "person.crop.circle.fill",
    android: "account_circle",
    web: "account_circle",
  },
} satisfies Record<TabName, TabSymbol>;

const CIRCLE_SIZE = 48;

export default function AppTabs() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const role = user ? roleName(user.role) : "";
  const userId = user ? String(user.id) : "";
  const [profileImage, setProfileImage] = useState<{
    userId: string;
    role: string;
    url: string | null;
  } | null>(null);
  const accountProfileImageUrl = mediaUrl(user?.profile_image ?? null);

  const loadProfileImage = useCallback(async () => {
    if (!userId || (role !== "patient" && role !== "doctor")) return;
    try {
      const profile =
        role === "doctor"
          ? await domainApi.doctorMe()
          : await domainApi.patientMe();
      setProfileImage({
        userId,
        role,
        url: mediaUrl(profile.profile_picture ?? null),
      });
    } catch {
      setProfileImage({ userId, role, url: accountProfileImageUrl });
    }
  }, [accountProfileImageUrl, role, userId]);

  useFocusEffect(
    useCallback(() => {
      void loadProfileImage();
    }, [loadProfileImage]),
  );

  const profileImageUrl =
    profileImage?.userId === userId && profileImage.role === role
      ? (profileImage.url ?? accountProfileImageUrl)
      : accountProfileImageUrl;

  return (
    <Tabs>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <CustomTabList bottomInset={insets.bottom} theme={theme}>
          <TabTrigger name="home" href="/(app)/(tabs)" asChild>
            <TabButton label="Home" symbol={TAB_SYMBOLS.home} />
          </TabTrigger>
          <TabTrigger name="explore" href="/(app)/(tabs)/explore" asChild>
            <TabButton label="Doctors" symbol={TAB_SYMBOLS.explore} />
          </TabTrigger>
          <TabTrigger name="profile" href="/(app)/(tabs)/profile" asChild>
            <TabButton
              label={
                !user
                  ? "Sign in"
                  : role === "doctor"
                    ? "Manage"
                    : role === "assistant"
                      ? "Doctors"
                      : "Profile"
              }
              symbol={TAB_SYMBOLS.profile}
              imageUri={user ? profileImageUrl : null}
            />
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

function TabButton({
  label,
  symbol,
  imageUri,
  isFocused,
  ...props
}: TabTriggerSlotProps & {
  label: string;
  symbol: TabSymbol;
  imageUri?: string | null;
}) {
  const theme = useTheme();
  const [failedImageUri, setFailedImageUri] = useState<string | null>(null);
  const [isPressed, setIsPressed] = useState(false);
  const { ref: _ref, onPressIn, onPressOut, ...pressableProps } = props;
  const showProfileImage = Boolean(imageUri && imageUri !== failedImageUri);

  // 0 = inactive, 1 = focused, 2 = pressed
  const stateProgress = useSharedValue(isFocused ? 1 : 0);
  const scale = useSharedValue(isFocused ? 1 : 0.94);

  useEffect(() => {
    if (isPressed) {
      stateProgress.value = withTiming(2, { duration: 130 });
      scale.value = withSpring(0.94, { damping: 16, stiffness: 320 });
    } else if (isFocused) {
      stateProgress.value = withTiming(1, { duration: 180 });
      scale.value = withSpring(1, { damping: 15, stiffness: 260 });
    } else {
      stateProgress.value = withTiming(0, { duration: 180 });
      scale.value = withSpring(0.94, { damping: 16, stiffness: 260 });
    }
  }, [isFocused, isPressed, scale, stateProgress]);

  const animatedCircleStyle = useAnimatedStyle(() => {
    const backgroundColor = interpolateColor(
      stateProgress.value,
      [0, 1, 2],
      ["rgba(0, 0, 0, 0)", Brand.primary, Brand.primaryDark],
    );
    const shadowOpacity =
      stateProgress.value === 0 ? 0 : stateProgress.value === 1 ? 0.24 : 0.36;

    return {
      backgroundColor,
      shadowOpacity,
      transform: [{ scale: scale.value }],
    };
  });

  const isActive = Boolean(isFocused || isPressed);

  return (
    <Pressable
      {...pressableProps}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(isFocused) }}
      onPressIn={(e) => {
        setIsPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setIsPressed(false);
        onPressOut?.(e);
      }}
      style={styles.tabButton}
    >
      <Animated.View style={[styles.tabButtonView, animatedCircleStyle]}>
        {showProfileImage && imageUri ? (
          <Image
            accessibilityIgnoresInvertColors
            source={{ uri: imageUri }}
            style={[styles.avatar, isActive && styles.activeAvatar]}
            onError={() => setFailedImageUri(imageUri)}
          />
        ) : (
          <SymbolView
            name={symbol}
            size={24}
            tintColor={isActive ? "#fff" : theme.textSecondary}
          />
        )}
      </Animated.View>
    </Pressable>
  );
}

function CustomTabList({
  bottomInset,
  theme,
  ...props
}: TabListProps & {
  bottomInset: number;
  theme: ReturnType<typeof useTheme>;
}) {
  return (
    <View
      {...props}
      style={[styles.tabBar, { bottom: Math.max(bottomInset, 12) }]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
          },
        ]}
      >
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  activeAvatar: {
    borderWidth: 2,
    borderColor: "#fff",
  },
  tabBar: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    paddingHorizontal: Spacing.three,
  },
  pill: {
    width: "100%",
    maxWidth: 420,
    minHeight: 64,
    borderRadius: 32,
    borderWidth: 1,
    overflow: "visible",
    shadowColor: "#10201E",
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  tabButton: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    outlineWidth: 0,
  },
  tabButtonView: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: Brand.primaryDark,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});
