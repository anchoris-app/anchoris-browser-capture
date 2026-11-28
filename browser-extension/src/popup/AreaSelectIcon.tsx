export function AreaSelectIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.5 1.75h-1a.75.75 0 0 0-.75.75v1" />
      <path d="M12.5 1.75h1a.75.75 0 0 1 .75.75v1" />
      <path d="M14.25 12.5v1a.75.75 0 0 1-.75.75h-1" />
      <path d="M3.5 14.25h-1a.75.75 0 0 1-.75-.75v-1" />
      <rect x="4.5" y="4.5" width="7" height="7" rx="1.2" />
    </svg>
  );
}

type SelectAreaButtonProps = {
  disabled?: boolean;
  onClick: () => void;
};

export function SelectAreaButton({ disabled, onClick }: SelectAreaButtonProps) {
  return (
    <button
      type="button"
      className="popup__button popup__button--secondary popup__button--with-icon"
      disabled={disabled}
      onClick={onClick}
    >
      <AreaSelectIcon />
      <span>Select area</span>
    </button>
  );
}
