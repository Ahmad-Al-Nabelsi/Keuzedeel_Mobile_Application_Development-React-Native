import { Directory, File, Paths } from "expo-file-system";
import type { PlacePhoto } from "./model";

function getPhotoDirectory() {
  return new Directory(Paths.document, "reislog-photos");
}

export async function savePhotoFile(uri: string): Promise<PlacePhoto> {
  const directory = getPhotoDirectory();

  directory.create({
    idempotent: true,
    intermediates: true,
  });

  const source = new File(uri);
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const extension = source.extension || ".jpg";
  const fileName = `${id}${extension}`;

  const destination = new File(directory, fileName);

  await source.copy(destination);

  return {
    id,
    fileName,
  };
}

export function getPhotoUri(photo: PlacePhoto): string {
  const directory = getPhotoDirectory();

  return new File(directory, photo.fileName).uri;
}

export function removePhotoFile(photo: PlacePhoto): void {
  const file = new File(getPhotoDirectory(), photo.fileName);

  if (file.exists) {
    file.delete();
  }
}