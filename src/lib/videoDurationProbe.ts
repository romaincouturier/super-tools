/**
 * Lecture de la durée d'une vidéo depuis le navigateur du staff.
 * YouTube : lecteur intégré (API iframe), sans clé. Fichier vidéo direct : métadonnées.
 * Renvoie null quand la durée ne peut pas être lue.
 */
const YT_TIMEOUT_MS = 10_000;
const FILE_TIMEOUT_MS = 10_000;

interface YtPlayer {
  cueVideoById(id: string): void;
  getDuration(): number;
  getVideoData(): { video_id?: string } | undefined;
  destroy(): void;
}
interface YtApi { Player: new (el: HTMLElement, options: Record<string, unknown>) => YtPlayer }
type YtWindow = Window & { YT?: YtApi; onYouTubeIframeAPIReady?: () => void };

let apiPromise: Promise<YtApi> | null = null;
let sharedPlayer: Promise<YtPlayer> | null = null;
let holder: HTMLDivElement | null = null;

function loadYouTubeApi(): Promise<YtApi> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<YtApi>((resolve, reject) => {
    const w = window as YtWindow;
    if (w.YT?.Player) { resolve(w.YT); return; }
    const previous = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => { previous?.(); if (w.YT) resolve(w.YT); };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => { apiPromise = null; reject(new Error("YouTube inaccessible")); };
    document.head.appendChild(script);
    window.setTimeout(() => { if (!w.YT?.Player) { apiPromise = null; reject(new Error("YouTube ne répond pas")); } }, YT_TIMEOUT_MS);
  });
  return apiPromise;
}

function getPlayer(firstId: string): Promise<YtPlayer> {
  if (sharedPlayer) return sharedPlayer;
  sharedPlayer = loadYouTubeApi().then((YT) => new Promise<YtPlayer>((resolve, reject) => {
    holder = document.createElement("div");
    holder.setAttribute("aria-hidden", "true");
    holder.style.cssText = "position:fixed;left:-9999px;top:0;width:320px;height:180px;";
    const target = document.createElement("div");
    holder.appendChild(target);
    document.body.appendChild(holder);
    const timer = window.setTimeout(() => reject(new Error("Lecteur YouTube indisponible")), YT_TIMEOUT_MS);
    const player: YtPlayer = new YT.Player(target, {
      width: 320, height: 180, videoId: firstId,
      playerVars: { autoplay: 0, controls: 0 },
      events: { onReady: () => { window.clearTimeout(timer); resolve(player); } },
    });
  }));
  sharedPlayer.catch(() => { releaseVideoDurationProbe(); });
  return sharedPlayer;
}

/** À appeler à la fin d'un relevé : retire le lecteur caché. */
export function releaseVideoDurationProbe(): void {
  const current = sharedPlayer;
  sharedPlayer = null;
  current?.then((p) => p.destroy()).catch(() => undefined);
  holder?.remove();
  holder = null;
}

async function probeYouTube(id: string): Promise<number | null> {
  const player = await getPlayer(id).catch(() => null);
  if (!player) return null;
  if (player.getVideoData()?.video_id !== id) player.cueVideoById(id);
  const started = Date.now();
  return new Promise((resolve) => {
    const tick = () => {
      const loaded = player.getVideoData()?.video_id === id;
      const duration = loaded ? Number(player.getDuration()) : 0;
      if (duration > 0) resolve(Math.round(duration));
      else if (Date.now() - started > YT_TIMEOUT_MS) resolve(null);
      else window.setTimeout(tick, 200);
    };
    tick();
  });
}

function probeFile(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const done = (value: number | null) => { window.clearTimeout(timer); video.removeAttribute("src"); video.load(); resolve(value); };
    const timer = window.setTimeout(() => done(null), FILE_TIMEOUT_MS);
    video.preload = "metadata";
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : null);
    video.onerror = () => done(null);
    video.src = url;
  });
}

/** `key` est l'identifiant renvoyé par `videoKey` (lmsLessonEstimate). */
export function probeVideoDuration(key: string, url: string): Promise<number | null> {
  if (key.startsWith("youtube:")) return probeYouTube(key.slice("youtube:".length));
  if (/\.(mp4|webm|mov|m4v|ogv)$/i.test(url.split("?")[0])) return probeFile(url);
  return Promise.resolve(null);
}
