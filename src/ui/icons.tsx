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
export const PeopleIcon = () => (
  <Icon>
    <circle cx="8" cy="8" r="3.5" />
    <path d="M2 20c0-4 2.5-6 6-6s6 2 6 6M15.5 4.8a3.5 3.5 0 0 1 0 6.4M17.5 14.5c2.8 0.7 4.5 2.5 4.5 5.5" />
  </Icon>
);
export const InviteIcon = () => (
  <Icon>
    <circle cx="9" cy="8" r="4" />
    <path d="M2 20c0-4 3-6 7-6s7 2 7 6M19 7v6M16 10h6" />
  </Icon>
);
