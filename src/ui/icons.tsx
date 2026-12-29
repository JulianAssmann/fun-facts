import type { ReactNode } from "react";

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
    {children}
  </svg>
);

export const PencilIcon = () => (
  <Icon>
    <path d="M4 20l1-5L16 4l4 4L9 19Z" />
  </Icon>
);
export const CrownIcon = () => (
  <Icon>
    <path d="M5 16 3 6l5 4 4-7 4 7 5-4-2 10H5Z" fill="currentColor" />
    <path d="M6 20h12" />
  </Icon>
);
export const InviteIcon = () => (
  <Icon>
    <circle cx="9" cy="8" r="4" />
    <path d="M2 20c0-4 3-6 7-6s7 2 7 6M19 7v6M16 10h6" />
  </Icon>
);
