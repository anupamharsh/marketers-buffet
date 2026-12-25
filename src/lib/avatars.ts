/** The 24 profile characters (public/avatars/*.svg). Someone without a picture gets one, picked from their account id so it stays the same. */
export const AVATARS = ["fox", "owl", "frog", "panda", "bear", "rabbit", "penguin", "koala", "tiger", "octopus", "whale", "dino", "robot", "monster", "cactus", "mushroom", "star", "moon", "cloud", "planet", "bulb", "camera", "cassette", "floppy"];
export function avatarFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATARS[h % AVATARS.length];
}
