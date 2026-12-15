import { useSyncExternalStore } from "react";

import type { Session } from "./create-session";
import type { SessionState } from "./session.types";

/** The session's state, re-rendering on every change. */
const useSession = (session: Session): SessionState =>
  useSyncExternalStore(session.subscribe, session.getState, session.getState);

export default useSession;
