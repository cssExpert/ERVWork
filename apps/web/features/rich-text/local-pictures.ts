import type { Picture } from "./editor";

/** What the server also shows as a picture. Anything else is an ordinary file. */
const KINDS = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"];

/** Pictures in a text that has no issue yet. They show from memory, and keep their ids when they are uploaded. */
export class LocalPictures {
  private held = new Map<string, { file: File; url: string }>();

  /** Null if the browser cannot show the file as a picture. */
  async add(file: File): Promise<Picture | null> {
    if (!KINDS.includes(file.type)) return null;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try { await image.decode(); } catch { URL.revokeObjectURL(url); return null; }
    const id = crypto.randomUUID();
    this.held.set(id, { file, url });
    return { id, alt: file.name, width: image.naturalWidth, height: image.naturalHeight };
  }
  url = (id: string) => this.held.get(id)?.url;
  file = (id: string) => this.held.get(id)?.file;
  clear() { for (const { url } of this.held.values()) URL.revokeObjectURL(url); this.held.clear(); }
}
