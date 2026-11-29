import { useTranslation } from "react-i18next";

interface FavoriteButtonProps {
  isFavorite: boolean;
  onToggle: () => void;
  disabled?: boolean;
  pending?: boolean;
  label?: string;
}

// Reusable favorite button with smooth visual feedback.
export default function FavoriteButton({
  isFavorite,
  onToggle,
  disabled = false,
  pending = false,
  label,
}: FavoriteButtonProps) {
  const { t } = useTranslation();

  const buttonLabel =
    label ??
    (isFavorite
      ? t("sharedComponents.removeFavorite")
      : t("sharedComponents.addFavorite"));

  const isDisabled = disabled || pending;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();

        if (!isDisabled) {
          onToggle();
        }
      }}
      disabled={isDisabled}
      aria-label={buttonLabel}
      aria-pressed={isFavorite}
      aria-busy={pending}
      title={buttonLabel}
      className={[
        "inline-flex h-10 w-10 shrink-0",
        "items-center justify-center rounded-lg",
        "bg-transparent",
        "transition-all duration-150 ease-out",
        "motion-reduce:transition-none",
        "focus-visible:outline-2",
        "focus-visible:outline-offset-2",
        "focus-visible:outline-nyu",

        disabled
          ? "cursor-not-allowed opacity-50"
          : pending
            ? "cursor-pointer"
            : "cursor-pointer hover:scale-110 hover:bg-amber-50 active:scale-90",

        isFavorite ? "text-amber-500" : "text-slate-400 hover:text-amber-500",
      ].join(" ")}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill={isFavorite ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="transition-colors duration-150 motion-reduce:transition-none"
      >
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
      </svg>
    </button>
  );
}
