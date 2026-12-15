import type { ReactElement, ReactNode } from "react";

import type { Logger } from "../logger/create-logger";
import useUpdatePolicy from "../update/use-update-policy";
import type { UseUpdatePolicyOptions } from "../update/use-update-policy";
import { UpdateRequiredScreen } from "./UpdateRequiredScreen";

export type UpdateGateProps = UseUpdatePolicyOptions & {
  children: ReactNode;
  /** The app's store page for this platform. */
  storeUrl: string;
  logger?: Logger;
};

/**
 * Renders the app, or the blocking update screen when this version is below the policy's
 * minimum. While the policy loads, or when it cannot be read, the app runs.
 */
export const UpdateGate = ({
  children,
  storeUrl,
  logger,
  ...options
}: UpdateGateProps): ReactElement =>
  useUpdatePolicy(options) === "update-required" ? (
    <UpdateRequiredScreen storeUrl={storeUrl} logger={logger} />
  ) : (
    <>{children}</>
  );
