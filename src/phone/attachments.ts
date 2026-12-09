// Photos and files to send with a prompt: taken with the camera, chosen
// from the photos or from the files, and made ready to send. Photos are
// made smaller first, as agents look at them no larger.

import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import type { Attachment, AttachmentLimits } from '@/protocol';

/** `bytes` as people read it: `10 MB`. */
export function megabytes(bytes: number): string {
  return `${Math.round(bytes / 1024 / 1024)} MB`;
}

/** The longest side of a photo sent: agents look at photos no larger. */
const PHOTO_SIDE = 2048;

/** A file chosen, not sent yet. */
export interface Draft {
  id: string;
  name: string;
  uri: string;
  /** A photo is shown as one, and made smaller before it is sent. */
  photo: boolean;
  width?: number;
  height?: number;
  size?: number;
}

let count = 0;
const nextId = () => `draft-${Date.now()}-${count++}`;

/** Takes a photo with the camera; `[]` when the user did not. */
export async function takePhoto(): Promise<Draft[]> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new Error('floon may not use the camera. Allow it in the system settings.');
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  return result.canceled ? [] : result.assets.map((asset) => fromPicker(asset, true));
}

/** Chooses photos, `room` at most. */
export async function choosePhotos(room: number): Promise<Draft[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: room,
    quality: 1,
  });
  return result.canceled ? [] : result.assets.slice(0, room).map((asset) => fromPicker(asset, false));
}

/** Chooses files of any kind, `room` at most. */
export async function chooseFiles(room: number): Promise<Draft[]> {
  const result = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
  if (result.canceled) return [];
  return result.assets
    .slice(0, room)
    .map((asset) => ({
      id: nextId(),
      name: asset.name,
      uri: asset.uri,
      photo: !!asset.mimeType?.startsWith('image/') && !asset.mimeType.includes('svg'),
      size: asset.size,
    }));
}

/** A name that says nothing: a number, or an id the camera made up. */
const MEANINGLESS = /^(\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\.\w+)?$/i;

function fromPicker(asset: ImagePicker.ImagePickerAsset, taken: boolean): Draft {
  const named = asset.fileName && !MEANINGLESS.test(asset.fileName);
  return {
    id: nextId(),
    name: !taken && named ? asset.fileName! : 'photo.jpg',
    uri: asset.uri,
    photo: true,
    width: asset.width,
    height: asset.height,
    size: asset.fileSize,
  };
}

/** What is too large of `drafts` for `limits`, to say so before anything is sent. */
export function tooLarge(drafts: Draft[], limits: AttachmentLimits): Draft[] {
  return drafts.filter((draft) => !draft.photo && (draft.size ?? 0) > limits.bytes);
}

/** Whether the files of `drafts` whose sizes are known already take more than `limits` let all together. */
export function tooMuchTogether(drafts: Draft[], limits: AttachmentLimits): boolean {
  if (limits.total == null) return false;
  const known = drafts.filter((draft) => !draft.photo).reduce((sum, draft) => sum + (draft.size ?? 0), 0);
  return known > limits.total;
}

/** Throws if `attachments`, as sent, take more than `limits` let all together. */
export function checkTogether(attachments: Attachment[], limits: AttachmentLimits) {
  if (limits.total == null) return;
  // Base64: 4 characters for 3 bytes.
  const bytes = attachments.reduce((sum, each) => sum + Math.floor((each.data.length * 3) / 4), 0);
  if (bytes > limits.total) {
    throw new Error(`Together the files are larger than ${megabytes(limits.total)}. Remove some to send the prompt.`);
  }
}

/** `draft` as it is sent: a photo smaller, as JPEG; a file as it is. */
export async function prepare(draft: Draft, limits: AttachmentLimits): Promise<Attachment> {
  if (!draft.photo) {
    const file = new File(draft.uri);
    if (file.size > limits.bytes) throw new Error(`${draft.name} is larger than ${megabytes(limits.bytes)}`);
    return { name: draft.name, data: await file.base64() };
  }
  const context = ImageManipulator.manipulate(draft.uri);
  const { width = 0, height = 0 } = draft;
  const side = Math.max(width, height);
  if (side > PHOTO_SIDE) {
    context.resize(width >= height ? { width: PHOTO_SIDE } : { height: PHOTO_SIDE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!saved.base64) throw new Error(`${draft.name} could not be read`);
  return { name: jpegName(draft.name), data: saved.base64 };
}

/** `name` ending as the JPEG it became. */
function jpegName(name: string): string {
  const stem = name.replace(/\.[^.]*$/, '');
  return `${stem || 'photo'}.jpg`;
}
