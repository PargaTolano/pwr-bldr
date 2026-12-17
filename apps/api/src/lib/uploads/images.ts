import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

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
