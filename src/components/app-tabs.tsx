import { useFocusEffect } from "expo-router";
import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs,
  type TabListProps,
  type TabTriggerSlotProps,
} from "expo-router/ui";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { domainApi } from "@/api/domain";
import { mediaUrl } from "@/config/api";
import { Brand, Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { useTheme } from "@/hooks/use-theme";
import { roleName } from "@/utils/domain";

type OwnProfileImage = { userId: string; role: string; url: string | null };
type TabSymbol = SymbolViewProps["name"];

const HOME_SYMBOL: TabSymbol = {
  ios: "house.fill",
  android: "home",
  web: "home",
};
const EXPLORE_SYMBOL: TabSymbol = {
  ios: "magnifyingglass",
  android: "search",
  web: "search",
};
const PROFILE_SYMBOL: TabSymbol = {
  ios: "person.crop.circle.fill",
  android: "account_circle",
  web: "account_circle",
};

export default function AppTabs() {
  const { user } = useAuth();
  const role = user ? roleName(user.role) : "";
  const [ownProfileImage, setOwnProfileImage] =
    useState<OwnProfileImage | null>(null);
  const [failedProfileImageUrl, setFailedProfileImageUrl] = useState<
    string | null
  >(null);
  const accountProfileImageUrl = mediaUrl(user?.profile_image ?? null);

  useFocusEffect(
    useCallback(() => {
      if (!user || (role !== "patient" && role !== "doctor")) return;
      let active = true;
      const userId = String(user.id);
      const request =
        role === "patient" ? domainApi.patientMe() : domainApi.doctorMe();
      void request
        .then((profile) => {
          if (active) {
            setOwnProfileImage({
              userId,
              role,
              url: mediaUrl(profile.profile_picture ?? null),
            });
          }
        })
        .catch(() => {
          if (active) {
            setOwnProfileImage({ userId, role, url: accountProfileImageUrl });
          }
        });
      return () => {
        active = false;
      };
    }, [user, role, accountProfileImageUrl]),
  );

  const currentProfileImage =
    ownProfileImage?.userId === String(user?.id) &&
    ownProfileImage.role === role
      ? ownProfileImage.url
      : null;
  const profileImageUrl = currentProfileImage ?? accountProfileImageUrl;

  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/(app)/(tabs)" asChild>
            <TabButton accessibilityLabel="Home" symbol={HOME_SYMBOL} />
          </TabTrigger>
          <TabTrigger name="explore" href="/(app)/(tabs)/explore" asChild>
            <TabButton accessibilityLabel="Doctors" symbol={EXPLORE_SYMBOL} />
          </TabTrigger>
          <TabTrigger name="profile" href="/(app)/(tabs)/profile" asChild>
            <TabButton
              accessibilityLabel={
                !user
                  ? "Sign in"
                  : role === "doctor"
                    ? "Manage"
                    : role === "assistant"
                      ? "Doctors"
                      : "Profile"
              }
              symbol={PROFILE_SYMBOL}
              imageUrl={profileImageUrl}
              failedImageUrl={failedProfileImageUrl}
              onImageError={() => {
                if (profileImageUrl) setFailedProfileImageUrl(profileImageUrl);
              }}
            />
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = TabTriggerSlotProps & {
  symbol: TabSymbol;
  imageUrl?: string | null;
  failedImageUrl?: string | null;
  onImageError?: () => void;
};

export function TabButton({
  isFocused,
  symbol,
  imageUrl,
  failedImageUrl,
  onImageError,
  ...props
}: TabButtonProps) {
  const theme = useTheme();
  const [hovered, setHovered] = useState(false);
  const { ref: _ref, ...pressableProps } = props;
  return (
    <Pressable
      {...pressableProps}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.iconButton,
          hovered && !isFocused && styles.hovered,
          isFocused && styles.selected,
        ]}
      >
        {imageUrl && imageUrl !== failedImageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.avatar}
            onError={onImageError}
          />
        ) : (
          <SymbolView
            name={symbol}
            size={24}
            tintColor={isFocused ? "#fff" : theme.textSecondary}
          />
        )}
      </View>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      {...props}
      style={[
        styles.tabListContainer,
        { bottom: Math.max(insets.bottom, Spacing.three) },
      ]}
    >
      <View
        style={[
          styles.pill,
          {
            borderColor: theme.backgroundSelected,
            backgroundColor: theme.backgroundElement,
          },
        ]}
      >
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1 },
  slot: { height: "100%" },
  avatar: { width: 24, height: 24, borderRadius: 12 },
  tabListContainer: {
    position: "absolute",
    bottom: Spacing.three,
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
    borderRadius: 28,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  hovered: {
    backgroundColor: Brand.softMint,
    shadowColor: Brand.primary,
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  selected: {
    backgroundColor: Brand.primary,
    borderRadius: 24,
    shadowColor: Brand.primary,
    shadowOpacity: 0.3,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  pressed: { opacity: 0.72 },
});
