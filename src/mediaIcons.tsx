// Iconos de reproducción rellenos (los de trazo se veían flojos a distancia).
import type { FC } from "react";

export const MEDIA = {
  play: "M8 5.1v13.8c0 .8.9 1.3 1.6.9l10.4-6.9c.6-.4.6-1.4 0-1.8L9.6 4.2C8.9 3.8 8 4.300 8 5.1z",
  pause: "M7 5h3.2c.4 0 .8.4.8.8v12.4c0 .4-.4.8-.8.8H7c-.4 0-.8-.4-.8-.8V5.8c0-.4.4-.8.8-.8zm6.8 0H17c.4 0 .8.4.8.8v12.4c0 .4-.4.8-.8.8h-3.2c-.4 0-.8-.4-.8-.8V5.8c0-.4.4-.8.8-.8z",
  prev: "M6 5h2.4v14H6zM19 6.2v11.6c0 .8-.9 1.2-1.5.8L9.600 12.800a1 1 0 0 1 0-1.6l7.900-5.800c.6-.4 1.500 0 1.500.8z",
  next: "M15.600 5H18v14h-2.4zM5 6.2v11.6c0 .8.9 1.2 1.5.8l7.900-5.800a1 1 0 0 0 0-1.6L6.500 5.400C5.9 5 5 5.4 5 6.2z",
  stop: "M7 6h10c.6 0 1 .4 1 1v10c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V7c0-.6.4-1 1-1z",
};

export const FillIcon: FC<{ d: string; size?: number; color: string }> = ({ d, size = 20, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true"><path d={d} /></svg>
);
