const PATHS = {
  chevron_down: 'M6 9l6 6 6-6',
  chevron_up: 'M6 15l6-6 6 6',
  chevron_right: 'M9 6l6 6-6 6',
  chevron_left: 'M15 6l-6 6 6 6',
  calendar: 'M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z M4 10h16 M8 3v4 M16 3v4',
  clock: 'M12 7v5l3 2 M12 21a9 9 0 100-18 9 9 0 000 18z',
  pin: 'M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z M12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14z M20 20l-4-4',
  sort: 'M7 4v16 M3 16l4 4 4-4 M17 20V4 M13 8l4-4 4 4',
  filter: 'M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M9 10v4 M17 16v4',
  heart: 'M12 20s-7-4.6-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.4-7 10-7 10z',
  bell: 'M6 16v-5a6 6 0 1112 0v5l1.5 2h-15L6 16z M10 21h4',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8z M4 21a8 8 0 0116 0',
  users: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7z M2 20a7 7 0 0114 0 M16 4.5a3.5 3.5 0 010 6.5 M18 20a7 7 0 00-3-5.7',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z M9 4v14 M15 6v14',
  graph: 'M6 7a2 2 0 100-4 2 2 0 000 4z M19 10a2 2 0 100-4 2 2 0 000 4z M10 21a2 2 0 100-4 2 2 0 000 4z M7.8 6.2l9.4 2.2 M6.8 8.9l2.5 8.2 M17.6 11.8l-6 5.4',
  route: 'M6 19a2 2 0 100-4 2 2 0 000 4z M18 9a2 2 0 100-4 2 2 0 000 4z M8 17h5a3 3 0 000-6h-2a3 3 0 010-6h5',
  walk: 'M13 5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z M9 21l2.5-7 M11.5 14L9 12l1-5 3.5 1 2 3.5 2.5 1 M13.5 14l3 3v4',
  bike: 'M6 18a3.5 3.5 0 100-7 3.5 3.5 0 000 7z M18 18a3.5 3.5 0 100-7 3.5 3.5 0 000 7z M6 14.5l4-7h5l3 7 M10 7.5l4 7',
  car: 'M5 16v-4l2-5h10l2 5v4 M3 16h18 M7 19.5a1 1 0 100-2 1 1 0 000 2z M17 19.5a1 1 0 100-2 1 1 0 000 2z M5 12h14',
  close: 'M6 6l12 12 M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  edit: 'M4 20h4L19 9l-4-4L4 16v4z M13.5 6.5l4 4',
  trash: 'M5 7h14 M10 7V4h4v3 M7 7l1 13h8l1-13 M10 11v6 M14 11v6',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 100-6 3 3 0 000 6z',
  eye_off: 'M3 3l18 18 M10.6 6.2A9.5 9.5 0 0112 6c6.5 0 10 6 10 6a17 17 0 01-3.2 3.9 M6.5 7.6A17 17 0 002 12s3.5 6 10 6c1.4 0 2.7-.3 3.8-.7 M9.9 9.9a3 3 0 004.2 4.2',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z',
  download: 'M12 4v11 M7 11l5 5 5-5 M5 20h14',
  upload: 'M12 16V5 M7 9l5-5 5 5 M5 20h14',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8L12 3.5z',
  share: 'M6 14a2.5 2.5 0 100-5 2.5 2.5 0 000 5z M18 8a2.5 2.5 0 100-5 2.5 2.5 0 000 5z M18 21a2.5 2.5 0 100-5 2.5 2.5 0 000 5z M8.2 10.4l7.6-4.3 M8.2 12.6l7.6 4.3',
  list: 'M8 6h12 M8 12h12 M8 18h12 M4 6h.01 M4 12h.01 M4 18h.01',
  home: 'M4 11l8-7 8 7 M6 10v10h12V10 M10 20v-6h4v6',
  school: 'M2 9l10-5 10 5-10 5L2 9z M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5',
  work: 'M4 8h16v11H4z M9 8V5h6v3 M4 13h16',
  flag: 'M5 21V4 M5 4h12l-2 4 2 4H5',
  alert: 'M12 3l10 18H2L12 3z M12 10v5 M12 18h.01',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18z M12 11v5 M12 8h.01',
  refresh: 'M20 11a8 8 0 10-2.3 5.7 M20 5v6h-6',
  lock: 'M6 11h12v9H6z M8 11V8a4 4 0 018 0v3',
  block: 'M12 21a9 9 0 100-18 9 9 0 000 18z M6 6l12 12',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  logout: 'M10 4H5v16h5 M15 8l4 4-4 4 M19 12H9',
  dashboard: 'M4 4h7v9H4z M13 4h7v5h-7z M13 11h7v9h-7z M4 15h7v5H4z',
  tag: 'M3 12V4h8l10 10-8 8L3 12z M7.5 8h.01',
  locate: 'M12 3v4 M12 17v4 M3 12h4 M17 12h4 M12 15a3 3 0 100-6 3 3 0 000 6z',
  swap: 'M7 7h13 M16 3l4 4-4 4 M17 17H4 M8 13l-4 4 4 4',
  arrow_up: 'M12 19V5 M6 11l6-6 6 6',
  arrow_down: 'M12 5v14 M6 13l6 6 6-6',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1 M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  history: 'M4 12a8 8 0 108-8 8 8 0 00-6 2.7L4 9 M4 4v5h5 M12 8v4l3 2',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z',
  one_way: 'M4 12h14 M13 7l5 5-5 5',
  cursor: 'M5 4l14 7-6 2-2 6L5 4z',
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: IconName;
  filled?: boolean;
  size?: number | string;
  className?: string;
}

export function Icon({ name, filled, size, className }: IconProps) {
  const style = size === undefined ? undefined : { width: size, height: size };
  return (
    <svg className={`icon${filled ? ' icon_fill' : ''}${className ? ` ${className}` : ''}`} viewBox="0 0 24 24" style={style} aria-hidden="true" focusable="false">
      {PATHS[name].split(' M').map((part, index) => (
        <path key={index} d={index === 0 ? part : `M${part}`} />
      ))}
    </svg>
  );
}
