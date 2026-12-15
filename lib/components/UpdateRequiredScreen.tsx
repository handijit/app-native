import { Button, EmptyState } from "@handijitcom/ui-native";
import { useState } from "react";
import type { ReactElement } from "react";
import { Linking } from "react-native";

import { useAppLabels } from "../labels/AppLabelsProvider";
import type { Logger } from "../logger/create-logger";
import { FullScreen } from "./FullScreen";

export type UpdateRequiredScreenProps = {
  /** The app's store page for this platform (App Store or Google Play). */
  storeUrl: string;
  /** Writes a failure to open the store. */
  logger?: Logger;
};

/** The blocking "Güncelleme gerekli" screen; its one action opens the store page. */
export const UpdateRequiredScreen = ({
  storeUrl,
  logger,
}: UpdateRequiredScreenProps): ReactElement => {
  const labels = useAppLabels();
  const [hasStoreFailed, setHasStoreFailed] = useState(false);
  const openStore = (): void => {
    Linking.openURL(storeUrl).then(
      () => setHasStoreFailed(false),
      (error: unknown) => {
        logger?.error("Opening the store page failed", { error });
        setHasStoreFailed(true);
      }
    );
  };
  return (
    <FullScreen testID="app-native-update-screen">
      <EmptyState
        icon="arrowUp"
        title={labels.updateTitle}
        description={
          hasStoreFailed ? labels.updateStoreFailed : labels.updateDescription
        }
        action={
          <Button variant="primary" onPress={openStore}>
            {labels.updateAction}
          </Button>
        }
      />
    </FullScreen>
  );
};
