import { useTheme } from "@handijitcom/ui-native";
import type { ReactElement, ReactNode } from "react";
import { StyleSheet, View } from "react-native";

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center" },
});

/** A whole screen on the page background with its content centred. Internal. */
export const FullScreen = ({
  children,
  testID,
}: {
  children: ReactNode;
  testID?: string;
}): ReactElement => {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      style={[styles.screen, { backgroundColor: theme.color.bgPage }]}
    >
      {children}
    </View>
  );
};
