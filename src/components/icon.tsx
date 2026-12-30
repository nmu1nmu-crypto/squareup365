import Svg, { Path } from 'react-native-svg';

const PATHS = {
  today: 'M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4M9 12l2 2 4-4',
  exercises: 'M3 9v6M21 9v6M6 6v12M18 6v12M6 12h12',
  workout: 'M12 5a8 8 0 1 0 0 16a8 8 0 0 0 0-16M12 9v4l3 2M9 2h6',
  history: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7v5l3 2',
  stats: 'M4 20V10M10 20V4M16 20v-7M21 20v-4',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  check: 'M5 12l5 5 9-10',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  user: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8M4 21c0-4 4-6 8-6s8 2 8 6',
  spark: 'M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z',
  target: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 0 0 0-9M12 12v.01',
  ai: 'M10 5l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM18.5 3v5M16 5.5h5M19 17v3M17.5 18.5h3',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
  chevron: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M16 16l5 5',
  send: 'M4 12l16-8-6 16-3-7z',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  mute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  hide: 'M4 4l16 16M9.5 5.9A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M6.2 7.3A15 15 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4-.9',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  shrink: 'M20 10h-6V4M14 10l7-7M4 14h6v6M10 14l-7 7',
  share: 'M12 15V4M8 8l4-4 4 4M5 13v6h14v-6',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 5H4v1a4 4 0 0 0 4 4M16 5h4v1a4 4 0 0 1-4 4M12 13v4M8 20h8M10 17h4',
  ruler: 'M4 15L15 4l5 5L9 20zM8 11l2 2M11 8l2 2M14 5l2 2',
  kettlebell: 'M9 9.5a4 4 0 1 1 6 0M8 20a6.5 6.5 0 1 1 8 0z',
  chat: 'M7 5h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5l-5 4v-4a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  heart: 'M12 20C5 15 3 12 3 8.5a4.5 4.5 0 0 1 9-1a4.5 4.5 0 0 1 9 1C21 12 19 15 12 20',
  pulse: 'M3 12h4l2-6 5 12 3-8 1 2h3',
  endless: 'M7 8.5a4 4 0 1 0 0 7c3-1 7-6 10-7a4 4 0 1 1 0 7c-3-1-7-6-10-7',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  unlink: 'M13 6.3l1-1a4 4 0 0 1 5.7 5.7l-2 2M11 17.7l-1 1A4 4 0 0 1 4.3 13l2-2M4 4l16 16',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6v.01M4.5 12v.01M4.5 18v.01',
  swap: 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4',
  more: 'M5.5 12v.01M12 12v.01M18.5 12v.01',
  explore: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  calendar: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  grip: 'M5 9h14M5 15h14',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  repeat: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5',
  archive: 'M4 5h16v4H4zM6 9v10h12V9M10 13h4',
  restore: 'M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3',
  sort: 'M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4',
  filter: 'M4 7h16M7 12h10M10 17h4',
  moon: 'M19 14a8 8 0 1 1-9-10a7 7 0 0 0 9 10',
  phone: 'M9 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M11 18h2',
  watch: 'M9 7h6a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2M9 7l.6-4h4.8l.6 4M9 17l.6 4h4.8l.6-4',
  figure: 'M12 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4M4 9h16M12 9v6M12 15l-4 6M12 15l4 6',
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={name === 'play' ? color : 'none'} stroke={color} strokeWidth={name === 'more' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <Path d={PATHS[name]} />
    </Svg>
  );
}
