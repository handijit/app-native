import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, Pressable, Text } from "react-native";
import type { AppStateStatus } from "react-native";

import {
  checkPermission,
  openAppSettings,
  requestPermission,
  usePermission,
} from "../lib";
import * as native from "./mocks/permissions.mock";

const CAMERA = "android.permission.CAMERA";

describe("requestPermission", () => {
  it("asks only when the system still can", async () => {
    native.checkPlatformPermission.mockResolvedValueOnce("denied");
    native.requestPlatformPermission.mockResolvedValueOnce("granted");
    const rationale = {
      title: "Kamera",
      message: "Fotoğraf çekmek için",
      buttonPositive: "Tamam",
    };
    expect(await requestPermission(CAMERA, { rationale })).toBe("granted");
    expect(native.requestPlatformPermission).toHaveBeenCalledWith(
      CAMERA,
      rationale
    );
  });

  it.each(["granted", "blocked", "unavailable"] as const)(
    "returns %s without a dialog",
    async (status) => {
      native.checkPlatformPermission.mockResolvedValueOnce(status);
      expect(await requestPermission(CAMERA)).toBe(status);
      expect(native.requestPlatformPermission).not.toHaveBeenCalled();
    }
  );

  it("counts limited access as granted", async () => {
    native.checkPlatformPermission.mockResolvedValueOnce("limited");
    expect(await checkPermission("ios.permission.PHOTO_LIBRARY")).toBe(
      "granted"
    );
  });

  it("maps a declined dialog to denied or blocked", async () => {
    native.checkPlatformPermission.mockResolvedValue("denied");
    native.requestPlatformPermission.mockResolvedValueOnce("denied");
    expect(await requestPermission(CAMERA)).toBe("denied");
    native.requestPlatformPermission.mockResolvedValueOnce("blocked");
    expect(await requestPermission(CAMERA)).toBe("blocked");
  });

  it("asks for notifications through their own API", async () => {
    native.checkNotificationPermission.mockResolvedValueOnce("denied");
    native.requestNotificationPermission.mockResolvedValueOnce("granted");
    expect(await requestPermission("notifications")).toBe("granted");
    expect(native.requestNotificationPermission).toHaveBeenCalledWith(
      ["alert", "badge", "sound"],
      undefined
    );
    native.checkNotificationPermission.mockResolvedValueOnce("denied");
    native.requestNotificationPermission.mockResolvedValueOnce("blocked");
    expect(
      await requestPermission("notifications", {
        notificationOptions: ["alert"],
      })
    ).toBe("blocked");
    expect(native.requestNotificationPermission).toHaveBeenLastCalledWith(
      ["alert"],
      undefined
    );
  });

  it("passes a platform error on", async () => {
    native.checkPlatformPermission.mockRejectedValueOnce(
      new Error("missing Info.plist key")
    );
    await expect(requestPermission(CAMERA)).rejects.toThrow("Info.plist");
  });

  it("opens the app's settings", async () => {
    await openAppSettings();
    expect(native.openApplicationSettings).toHaveBeenCalled();
  });
});

describe("usePermission", () => {
  let onChange: ((status: AppStateStatus) => void) | undefined;
  const remove = jest.fn();

  beforeEach(() => {
    jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_type, listener) => {
        onChange = listener as (status: AppStateStatus) => void;
        return { remove };
      });
  });

  const Probe = () => {
    const camera = usePermission(CAMERA);
    return (
      <>
        <Text>{camera.status ?? "unknown"}</Text>
        <Pressable
          role="button"
          aria-label="ask"
          onPress={() => void camera.request()}
        />
        <Pressable
          role="button"
          aria-label="settings"
          onPress={() => void camera.openSettings()}
        />
      </>
    );
  };

  it("checks on mount, asks on request and checks again on return", async () => {
    native.checkPlatformPermission
      .mockResolvedValueOnce("denied")
      .mockResolvedValueOnce("denied");
    native.requestPlatformPermission.mockResolvedValueOnce("blocked");
    const { unmount } = await render(<Probe />);
    expect(await screen.findByText("denied")).toBeOnTheScreen();
    expect(native.requestPlatformPermission).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "ask" }));
    expect(await screen.findByText("blocked")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "settings" }));
    expect(native.openApplicationSettings).toHaveBeenCalled();

    native.checkPlatformPermission.mockResolvedValueOnce("granted");
    await act(async () => onChange?.("background"));
    await act(async () => onChange?.("active"));
    expect(await screen.findByText("granted")).toBeOnTheScreen();

    await unmount();
    expect(remove).toHaveBeenCalled();
  });

  it("keeps the last status when a check fails, and ignores answers after unmount", async () => {
    native.checkPlatformPermission.mockRejectedValueOnce(new Error("x"));
    const { unmount } = await render(<Probe />);
    await act(async () => undefined);
    expect(screen.getByText("unknown")).toBeOnTheScreen();
    let finish: (status: "granted") => void = () => undefined;
    native.checkPlatformPermission.mockImplementationOnce(
      () => new Promise((resolve) => (finish = resolve))
    );
    await act(async () => onChange?.("active"));
    await unmount();
    await act(async () => finish("granted"));
  });
});
