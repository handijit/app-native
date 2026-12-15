import { OfflineBanner } from "@handijitcom/ui-native";
import type { OfflineBannerProps } from "@handijitcom/ui-native";
import type { ReactElement } from "react";

import useIsOnline from "./use-is-online";

export type NetworkBannerProps = OfflineBannerProps;

/** ui-native's `OfflineBanner` while the device is offline; nothing while it is online. */
export const NetworkBanner = (
  props: NetworkBannerProps
): ReactElement | null => (useIsOnline() ? null : <OfflineBanner {...props} />);
