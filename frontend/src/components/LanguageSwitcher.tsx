import { useEffect } from "react";

import {
  useMutation,
  useIsMutating,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { useTranslation } from "react-i18next";

import { useAuth } from "../context/AuthContext";
import { auth } from "../config/firebase";

import { getUserProfile, updateUserPreferences } from "../api/user";

import type { SupportedLanguage } from "../api/user";

// Synchronize language preferences with the cloud account.
export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation();

  const { user, idToken, loading } = useAuth();

  const queryClient = useQueryClient();

  const uid = user?.uid;

  const queryKey = ["account", "profile", uid];

  const mutationKey = ["account", "language", uid];

  const chinese = i18n.language.toLowerCase().startsWith("zh");

  // Load the authenticated user's preferences.
  const profileQuery = useQuery({
    queryKey,

    queryFn: async ({ signal }) => {
      const currentUser = auth.currentUser;

      if (!currentUser || currentUser.uid !== uid) {
        throw new Error("Authentication is required.");
      }

      const token = await currentUser.getIdToken();

      if (auth.currentUser !== currentUser) {
        throw new Error("Authentication changed.");
      }

      return getUserProfile(token, signal);
    },

    enabled: Boolean(uid && idToken),
    staleTime: 60000,
    retry: 1,
  });

  const savingLanguage =
    useIsMutating({
      mutationKey,
    }) > 0;

  const savedLanguage = profileQuery.data?.preferences?.language;

  // Restore the language stored in the current account.
  useEffect(() => {
    if (
      uid &&
      idToken &&
      auth.currentUser?.uid === uid &&
      !savingLanguage &&
      !profileQuery.isFetching &&
      (savedLanguage === "en" || savedLanguage === "zh")
    ) {
      if (i18n.language !== savedLanguage) {
        void i18n.changeLanguage(savedLanguage);
      }
    }
  }, [
    uid,
    idToken,
    savedLanguage,
    savingLanguage,
    profileQuery.isFetching,
    i18n,
  ]);

  // Save language preferences to Firestore.
  const languageMutation = useMutation({
    mutationKey,

    mutationFn: async (language: SupportedLanguage) => {
      const currentUser = auth.currentUser;

      if (!currentUser || currentUser.uid !== uid) {
        throw new Error("Authentication is required.");
      }

      const token = await currentUser.getIdToken();

      if (auth.currentUser !== currentUser) {
        throw new Error("Authentication changed.");
      }

      return updateUserPreferences(token, {
        language,
      });
    },

    onSuccess: async (profile) => {
      if (auth.currentUser?.uid !== uid) {
        return;
      }

      const language = profile.preferences.language;

      if (language === "en" || language === "zh") {
        await i18n.changeLanguage(language);
      }

      await queryClient.invalidateQueries({
        queryKey,
      });
    },
  });

  // Handle language selection.
  function handleLanguageChange(language: SupportedLanguage) {
    if (loading || savingLanguage) {
      return;
    }

    if (i18n.language === language) {
      return;
    }

    // Guests store their preferences locally.
    if (!user) {
      void i18n.changeLanguage(language);
      return;
    }

    // Authenticated users store preferences in Firestore.
    if (idToken) {
      languageMutation.mutate(language);
    }
  }

  const disabled =
    loading ||
    savingLanguage ||
    Boolean(user && (!idToken || !profileQuery.data));

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-2">
        {(["en", "zh"] as const).map((language) => (
          <button
            key={language}
            type="button"
            disabled={disabled}
            onClick={() => handleLanguageChange(language)}
            aria-pressed={i18n.language === language}
            className={[
              "rounded px-3 py-1",
              "transition-colors duration-150",
              "motion-reduce:transition-none",
              "disabled:opacity-60",
              "disabled:cursor-not-allowed",
              i18n.language === language
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700",
            ].join(" ")}
          >
            {language === "en" ? t("language.english") : t("language.chinese")}
          </button>
        ))}
      </div>

      {languageMutation.isError && (
        <span role="alert" className="text-xs text-red-700">
          {chinese ? "语言保存失败，请重试。" : "Unable to save language."}
        </span>
      )}

      {user && profileQuery.isError && (
        <button
          type="button"
          onClick={() => void profileQuery.refetch()}
          className="text-xs text-nyu underline"
        >
          {chinese ? "重新加载语言偏好" : "Retry language sync"}
        </button>
      )}
    </div>
  );
}
