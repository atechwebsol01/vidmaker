export type ShotStatus =
  | "idle"
  | "framing"
  | "framed"
  | "animating"
  | "animated"
  | "failed";

export interface Shot {
  id: string;
  project_id: string;
  scene_no: number;
  shot_no: number;
  sort: number;
  description: string;
  camera: string | null;
  duration_seconds: number;
  dialogue: string | null;
  narration: string | null;
  image_prompt: string | null;
  video_prompt: string | null;
  image_url: string | null;
  video_url: string | null;
  audio_url: string | null;
  status: ShotStatus;
  created_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  title: string;
  logline: string | null;
  genre: string | null;
  tone: string | null;
  status: "draft" | "scripted" | "in_production" | "wrapped";
  screenplay: Screenplay | null;
  created_at: string;
  updated_at: string;
}

export interface ScreenplayShot {
  description: string;
  camera: string;
  duration_seconds: number;
  dialogue: string | null;
  narration: string | null;
  image_prompt: string;
  video_prompt: string;
}

export interface ScreenplayScene {
  number: number;
  title: string;
  setting: string;
  time_of_day: string;
  description: string;
  shots: ScreenplayShot[];
}

export interface Screenplay {
  title: string;
  logline: string;
  genre: string;
  tone: string;
  treatment: string;
  visual_style: string;
  scenes: ScreenplayScene[];
}
