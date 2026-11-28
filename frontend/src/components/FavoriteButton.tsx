
interface FavoriteButtonProps {
  isFavorite: boolean;
  onToggle: () => void;
  disabled?: boolean;
  label?: string;
}

export default function FavoriteButton({
  isFavorite,
  onToggle,
  disabled = false,
  label,
}: FavoriteButtonProps) {
  const buttonLabel =
    label ??
    (isFavorite
      ? "Remove from favorites"
      : "Add to favorites");

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();
        onToggle();
      }}
      disabled={disabled}
      aria-label={buttonLabel}
      aria-pressed={isFavorite}
      title={buttonLabel}
      style={{
        background: "transparent",
        border: "none",
        fontSize: "26px",
        color: isFavorite ? "#EAB308" : "#888888",
        cursor: disabled ? "not-allowed" : "pointer",
        padding: "4px 8px",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {isFavorite ? "★" : "☆"}
    </button>
  );
}
