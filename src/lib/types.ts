export type SceneType = 'youtube' | 'video' | 'image' | 'text' | 'weather' | 'rss' | 'site' | 'banner' | 'zones';
export type WeatherTheme = 'padrao' | 'ceu' | 'noite' | 'aurora' | 'ondas' | 'minimalista' | 'detalhado';
export type Orientation = 'landscape' | 'portrait';
export type Priority = 'padrao' | 'destaque' | 'premium';

export interface Filters {
  brightness: number; // 0..200 (%)
  contrast: number;
  saturate: number;
  blur: number; // px
  grayscale: number; // %
  sepia: number; // %
}

export interface SceneConfig {
  bg?: string;
  transition?: string;
  anim_in?: string;
  anim_out?: string;
  anim_loop?: string;
  anim_speed?: number; // seconds
  anim_delay?: number; // seconds
  // youtube
  url?: string;
  video_id?: string;
  title?: string;
  thumbnail?: string;
  yt_duration?: number;
  start?: number;
  end?: number;
  mute?: boolean;
  play_full?: boolean;
  // video
  video_url?: string;
  video_duration?: number;
  video_mute?: boolean;
  // image
  image_url?: string;
  fit?: 'cover' | 'contain' | 'fill';
  rotate?: number;
  flip_h?: boolean;
  flip_v?: boolean;
  radius?: number;
  border_w?: number;
  border_color?: string;
  opacity?: number;
  filters?: Filters;
  // text
  text?: string;
  font_family?: string;
  font_size?: number;
  font_color?: string;
  highlight_color?: string;
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  shadow?: boolean;
  outline?: boolean;
  outline_color?: string;
  text_bg_color?: string;
  text_bg_opacity?: number;
  gradient?: boolean;
  gradient_color?: string;
  padding_v?: number;
  // weather
  weather_mode?: 'gps' | 'ip' | 'city';
  weather_city?: string;
  weather_show_clock?: boolean;
  weather_theme?: WeatherTheme;
  weather_bg_image?: string; // imagem de fundo propria (png/jpg/webp/gif/svg/bmp)
  // site / link
  site_url?: string;
  site_zoom?: number; // 50..150 (%)
  site_refresh_min?: number; // 0 = nao atualizar
  site_scroll?: boolean;
  site_scroll_speed?: number; // px/s
  // rss
  rss_url?: string;
  rss_label?: string;
  rss_rotate?: number;
  // banner
  banner?: BannerDoc;
  // zones
  zones?: Zone[];
  layout_label?: string;
}

export interface Scene {
  id: string;
  playlist_id: string | null;
  name: string;
  type: SceneType;
  active: boolean;
  duration_sec: number;
  position: number;
  config: SceneConfig;
  created_at?: string;
}

export interface PlaylistSide {
  enabled?: boolean;
  type?: 'none' | 'clock' | 'weather' | 'logo' | 'text';
  text?: string;
  logo_url?: string;
}

export interface Playlist {
  id: string;
  name: string;
  orientation: Orientation;
  active: boolean;
  side_left?: PlaylistSide | null;
  side_right?: PlaylistSide | null;
  created_at?: string;
}

export interface Tv {
  id: string;
  name: string;
  code: string;
  orientation: Orientation;
  rotation?: number; // 0, 90, 180, 270 (girar a tela fisica)
  location?: string;
  playlist_id: string | null;
  last_seen?: string | null;
  created_at?: string;
}

export interface Ticker {
  id: string;
  playlist_id: string | null;
  text: string;
  source: 'manual' | 'rss' | 'weather';
  direction: 'left' | 'right' | 'up' | 'down';
  pos: 'top' | 'bottom' | 'left' | 'right';
  angle: number;
  speed: number;
  font_family: string;
  font_size: number;
  color: string;
  bg_color: string;
  bg_opacity: number;
  separator: string;
  overlay: boolean;
  active: boolean;
  template?: string; // classico | claro | destaque | minimalista | urgente | azul | dourado | neon
  effect?: string; // none | glow | color | blink (efeito animado nas letras)
}

export interface Partner {
  id: string;
  name: string;
  whatsapp: string;
  message: string;
  logo_url: string;
  display_sec: number;
  priority: Priority;
  active: boolean;
  views: number;
}

export interface BannerItem {
  id: string;
  kind: 'text' | 'image' | 'shape';
  x: number; y: number; w: number; h: number;
  rotate: number;
  opacity: number;
  // text
  text?: string;
  font_family?: string;
  font_size?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  highlight_color?: string;
  shadow?: boolean;
  outline?: boolean;
  outline_color?: string;
  text_bg?: boolean;
  text_bg_color?: string;
  text_bg_opacity?: number;
  gradient?: boolean;
  gradient_color?: string;
  align?: 'left' | 'center' | 'right';
  // image
  src?: string;
  fit?: 'cover' | 'contain' | 'fill';
  radius?: number;
  // shape
  shape?: 'rect' | 'circle';
  fill?: string;
  border_w?: number;
  border_color?: string;
  // anims
  anim_in?: string;
  anim_loop?: string;
  anim_speed?: number;
  anim_delay?: number;
}

export interface BannerDoc {
  w: number;
  h: number;
  bg_type: 'color' | 'gradient' | 'image';
  bg_color: string;
  bg_gradient: string;
  bg_image: string;
  items: BannerItem[];
}

export interface Zone {
  id: string;
  x: number; y: number; w: number; h: number; // percent
  type: SceneType | 'clock' | 'ticker' | 'scene';
  scene_id?: string;
  config?: SceneConfig;
}

export interface WeatherDay {
  date: string;
  min: number;
  max: number;
  code: number;
}

export interface WeatherHour {
  time: string;
  temp: number;
  code: number;
  pop: number; // probabilidade de precipitacao (%)
}

export interface WeatherData {
  city: string;
  temp: number;
  feels: number;
  min: number;
  max: number;
  humidity: number;
  wind: number;
  code: number;
  isDay: number; // 1 = dia, 0 = noite
  daily: WeatherDay[];
  hourly?: WeatherHour[];
  sunrise?: string;
  sunset?: string;
  uv?: number;
  pop?: number;
  updated_at: number;
}

export interface RssItem {
  title: string;
  link: string;
  image: string;
  source: string;
  date: string;
}

export const FONTS = [
  'Inter', 'Poppins', 'Montserrat', 'Oswald', 'Bebas Neue', 'Anton',
  'Roboto Condensed', 'Playfair Display', 'Lobster', 'Dancing Script', 'Georgia', 'Arial',
  'Righteous', 'Bungee', 'Pacifico', 'Shrikhand', 'Archivo Black', 'Rubik Mono One'
];

export const TRANSITIONS = ['fade', 'slide', 'zoom', 'none'];
export const ANIMS_IN = ['none', 'fade', 'up', 'down', 'left', 'right', 'zoom', 'flip'];
export const ANIMS_OUT = ['none', 'fade', 'up', 'down', 'left', 'right', 'zoom'];
export const ANIMS_LOOP = ['none', 'pulse', 'float', 'shake', 'blink', 'spin'];

export const DEFAULT_FILTERS: Filters = { brightness: 100, contrast: 100, saturate: 100, blur: 0, grayscale: 0, sepia: 0 };

export function newSceneConfig(type: SceneType): SceneConfig {
  const base: SceneConfig = {
    bg: '#000000',
    transition: 'fade',
    anim_in: 'fade',
    anim_out: 'fade',
    anim_loop: 'none',
    anim_speed: 0.6,
    anim_delay: 0
  };
  if (type === 'youtube') Object.assign(base, { mute: true, play_full: true, start: 0, end: 0, fit: undefined });
  if (type === 'video') Object.assign(base, { video_mute: true });
  if (type === 'image') Object.assign(base, { fit: 'cover', rotate: 0, flip_h: false, flip_v: false, radius: 0, border_w: 0, border_color: '#FFFFFF', opacity: 100, filters: { ...DEFAULT_FILTERS } });
  if (type === 'text') Object.assign(base, { text: '', font_family: 'Inter', font_size: 90, font_color: '#FFFFFF', highlight_color: '#22C55E', bold: true, italic: false, align: 'center', shadow: true, outline: false, outline_color: '#000000', text_bg_color: '#111827', text_bg_opacity: 0, gradient: false, gradient_color: '#22C55E', padding_v: 30 });
  if (type === 'weather') Object.assign(base, { weather_mode: 'ip', weather_city: '', weather_show_clock: true, weather_theme: 'ceu' });
  if (type === 'rss') Object.assign(base, { rss_url: '', rss_label: '', rss_rotate: 12 });
  if (type === 'site') Object.assign(base, { site_url: '', site_zoom: 100, site_refresh_min: 0, site_scroll: false, site_scroll_speed: 40, bg: '#FFFFFF' });
  return base;
}
