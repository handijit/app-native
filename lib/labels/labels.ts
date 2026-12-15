/**
 * Every string this package shows by itself, in Turkish. An app changes them through
 * `AppLabelsProvider`; the retry button and the offline banner use ui-native's `LabelsProvider`.
 */
export const DEFAULT_APP_LABELS = {
  errorTitle: "Bir sorun oluştu",
  errorDescription:
    "Bu ekran açılamadı. Yeniden deneyin; sorun sürerse uygulamayı kapatıp açın.",
  updateTitle: "Güncelleme gerekli",
  updateDescription:
    "Bu sürüm artık desteklenmiyor. Devam etmek için uygulamayı güncelleyin.",
  updateAction: "Güncelle",
  updateStoreFailed:
    "Mağaza açılamadı. Uygulamayı App Store ya da Google Play'den güncelleyin.",
} as const;

export type AppLabels = { [K in keyof typeof DEFAULT_APP_LABELS]: string };
