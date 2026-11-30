import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "./locales/en.json" with { type: "json" };
import zh from "./locales/zh.json" with { type: "json" };

const savedLanguage = typeof window === "undefined" ? null : window.localStorage.getItem("language");

void i18n.use(initReactI18next).init({
  resources: {
    en: {
      translation: en,
    },
    zh: {
      translation: zh,
    },
  },
  lng: savedLanguage === "zh" ? "zh" : "en",
  fallbackLng: "en",
  supportedLngs: ["en", "zh"],
  interpolation: {
    escapeValue: false,
  },
});

if (typeof window !== "undefined") {
  i18n.on("languageChanged", (language) => {
    window.localStorage.setItem("language", language);
    document.documentElement.lang = language;
  });
  document.documentElement.lang = i18n.language;
}

export default i18n;