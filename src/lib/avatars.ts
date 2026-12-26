/** The 24 profile characters (public/avatars/*.svg). Someone without a picture gets one, picked from their account id so it stays the same. */
export const AVATARS = ["fox", "owl", "frog", "panda", "bear", "rabbit", "penguin", "koala", "tiger", "octopus", "whale", "dino", "robot", "monster", "cactus", "mushroom", "star", "moon", "cloud", "planet", "bulb", "camera", "cassette", "floppy"];
export function avatarFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATARS[h % AVATARS.length];
}

/** The six site colours a character's circle can have. */
export const AVATAR_BGS = { mint: "#9FE8C0", yellow: "#FFC72C", pink: "#FF9AD5", lilac: "#D9C8FF", blue: "#2B4BEA", orange: "#FF6A3D" } as const;
export type AvatarBg = keyof typeof AVATAR_BGS;

/** How a person looks: their upload, or their character on a colour. */
export type Face = { photo?: string | null; avatar?: string | null; bg?: string | null };

export function faceOf(id: string, f: Face) {
  const avatar = f.avatar && AVATARS.includes(f.avatar) ? f.avatar : avatarFor(id);
  const bg = f.bg && f.bg in AVATAR_BGS ? AVATAR_BGS[f.bg as AvatarBg] : AVATAR_BGS.lilac;
  return f.photo ? { src: f.photo, bg: "#ffffff", photo: true } : { src: `/avatars/${avatar}.svg`, bg, photo: false };
}

/** "Display name": what others see on comments. Starts as the first name. */
export const firstName = (name?: string | null, email?: string | null) =>
  ((name || "").trim().split(/\s+/)[0] || (email || "").split("@")[0].split(/[._+-]/)[0] || "there").replace(/^./, (c) => c.toUpperCase());
