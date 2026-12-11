import { t } from './i18n.ts';
import { photoFilename } from './photo-export.ts';
import { dialogNavigation } from './dialog-navigation.ts';

interface PhotoWorld {
  setPhotoView(view: { angle: number; fov: number; sky: string } | null): void;
  capturePhoto(): Promise<Blob>;
}
interface PhotoOptions {
  getRace(): { mode: string; phase: string; trackId: string };
  getWorld(): PhotoWorld | null | undefined;
  cue(name: string): void;
}

/** Free Roam photo mode: opens from the pause screen, frames the car and saves a PNG. */
export function setupPhotoUI({ getRace, getWorld, cue }: PhotoOptions): void {
  const $ = <T extends Element = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
  const photoDialog = $<HTMLDialogElement>('#photo-screen');
  const status = $('#photo-status');
  const opener = $('#photo-open'), saveButton = $<HTMLButtonElement>('#photo-save');
  let photoWorld: PhotoWorld | null = null, visit = 0;
  const navigation = dialogNavigation(photoDialog, restoreScene);
  const tools = $('.photo-tools');
  const advanced = $<HTMLDetailsElement>('#photo-advanced');
  const updatePhotoView = (): void => photoWorld?.setPhotoView({
    angle: Number($<HTMLInputElement>('#photo-orbit').value), fov: Number($<HTMLInputElement>('#photo-fov').value),
    sky: $<HTMLSelectElement>('#photo-sky').value,
  });
  opener.addEventListener('click', () => {
    const race = getRace(), world = getWorld();
    if (race.mode !== 'free' || race.phase !== 'paused' || !world || photoDialog.open) return;
    restoreScene(); // Native close events may still be queued.
    photoWorld = world; visit++;
    advanced.open = false;
    navigation.open();
    updatePhotoView();
    document.body.classList.add('photo-studio');
    $('#photo-orbit').focus({ preventScroll: true });
    tools.scrollTop = 0;
    status.textContent = t('photo.status');
    cue('ui');
  });
  for (const id of ['photo-orbit', 'photo-fov', 'photo-sky']) $('#' + id).addEventListener('input', updatePhotoView);
  function restoreScene() {
    const world = photoWorld;
    if (!world) return;
    photoWorld = null;
    document.body.classList.remove('photo-studio');
    saveButton.disabled = false;
    world.setPhotoView(null);
  }
  $('#photo-close').addEventListener('click', () => navigation.close());
  photoDialog.addEventListener('cancel', event => { event.preventDefault(); navigation.close(); });
  photoDialog.addEventListener('close', () => {
    if (photoDialog.open) return;
    restoreScene();
    opener.focus({ preventScroll: true });
    cue('ui');
  });
  saveButton.addEventListener('click', async () => {
    const world = photoWorld, token = visit, track = getRace().trackId;
    const current = () => photoDialog.open && photoWorld === world && visit === token;
    if (!world || !current() || saveButton.disabled) return;
    saveButton.disabled = true;
    let url: string | undefined;
    try {
      const blob = await world.capturePhoto();
      if (!current()) return;
      url = URL.createObjectURL(blob);
      const download = document.createElement('a');
      download.href = url; download.download = photoFilename(track);
      download.click();
      const exported = url;
      setTimeout(() => URL.revokeObjectURL(exported), 5000);
      url = undefined;
      status.textContent = t('photo.ready');
      cue('photo');
    } catch {
      if (url) URL.revokeObjectURL(url);
      if (current()) status.textContent = t('photo.error');
    } finally { if (current()) saveButton.disabled = false; }
  });
}
