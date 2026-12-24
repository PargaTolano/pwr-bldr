import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PICTURE_MESSAGES, PICTURE_MIN_PX } from "@pwr-bldr/shared";
import { imageSize } from "image-size";

export type ImageType = "jpg" | "png" | "webp" | "gif";

export interface Image {
  data: Buffer;
  type: ImageType;
}

const root = () => process.env.UPLOADS_DIR ?? "/uploads";

export const exerciseImageDir = (exerciseId: string) => join(root(), "exercises", exerciseId);

const startsWith = (data: Buffer, bytes: string, at = 0) =>
  data.subarray(at, at + bytes.length).equals(Buffer.from(bytes, "latin1"));

/** The type according to the leading bytes. The client's file name and MIME type are not trusted. */
export function imageType(data: Buffer): ImageType | null {
  if (startsWith(data, "\xff\xd8\xff")) return "jpg";
  if (startsWith(data, "\x89PNG\r\n\x1a\n")) return "png";
  if (startsWith(data, "GIF87a") || startsWith(data, "GIF89a")) return "gif";
  if (startsWith(data, "RIFF") && startsWith(data, "WEBP", 8)) return "webp";
  return null;
}

/** Writes all the images or none. Returns the new file names in the order given. */
export async function saveExerciseImages(exerciseId: string, images: Image[]): Promise<string[]> {
  const temporary = join(root(), "tmp");
  await mkdir(temporary, { recursive: true });
  await mkdir(join(root(), "exercises"), { recursive: true });
  const folder = await mkdtemp(join(temporary, "upload-"));
  try {
    const names: string[] = [];
    for (const { data, type } of images) {
      const name = `${randomUUID()}.${type}`;
      await writeFile(join(folder, name), data);
      names.push(name);
    }
    await rename(folder, exerciseImageDir(exerciseId));
    return names;
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
}

export const removeExerciseImages = (exerciseId: string) =>
  rm(exerciseImageDir(exerciseId), { recursive: true, force: true });

export const profilePictureDir = (userId: string) => join(root(), "profiles", userId);

export const pictureUrl = (user: { id: string; picture: string | null }) =>
  user.picture ? `/api/uploads/profiles/${user.id}/${user.picture}` : null;

/** The picture as a PNG or JPG that is large enough, or why it is not one. */
export function checkPicture(data: Buffer): { image: Image } | { problem: string } {
  const type = imageType(data);
  if (type !== "png" && type !== "jpg") return { problem: PICTURE_MESSAGES.type };
  let size: { width: number; height: number };
  try {
    size = imageSize(data);
  } catch {
    return { problem: PICTURE_MESSAGES.type };
  }
  if (Math.min(size.width, size.height) < PICTURE_MIN_PX) return { problem: PICTURE_MESSAGES.dimensions };
  return { image: { data, type } };
}

/** Returns the new file's name. The old picture stays until the row points here (008 research R17). */
export async function saveProfilePicture(userId: string, { data, type }: Image): Promise<string> {
  const name = `${randomUUID()}.${type}`;
  await mkdir(profilePictureDir(userId), { recursive: true });
  await writeFile(join(profilePictureDir(userId), name), data);
  return name;
}

export const removeProfilePicture = (userId: string, name: string) =>
  rm(join(profilePictureDir(userId), name), { force: true });
