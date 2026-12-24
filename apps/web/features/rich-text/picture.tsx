"use client";

import { ImageOff } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@ervwork/ui/components/dialog";
import { fileUrl } from "@/features/issues/file-url";

interface Shown { id: string; name: string; width: number; height: number }

/** One picture at full size. Not optimized by Next: the optimizer has no session, and its cache would be shared between readers. */
export function PictureDialog({ workspace, picture, onClose }: { workspace: string; picture: Shown | null; onClose: () => void }) {
  return (
    <Dialog open={picture !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] w-auto max-w-[94vw] gap-3 p-4 sm:max-w-[94vw]">
        <DialogTitle className="truncate pr-8 text-sm font-medium">{picture?.name}</DialogTitle>
        <DialogDescription className="sr-only">Full size picture</DialogDescription>
        {picture && <Image unoptimized src={fileUrl(workspace, picture.id)} alt={picture.name} width={picture.width} height={picture.height} className="mx-auto h-auto max-h-[78dvh] w-auto max-w-full rounded-sm object-contain" />}
      </DialogContent>
    </Dialog>
  );
}

/** A picture inside a description or a comment. A click shows it at full size. `missing` when its file was deleted. */
export function TextPicture({ workspace, missing, ...picture }: Shown & { workspace: string; missing: boolean }) {
  const [open, setOpen] = useState(false);
  if (missing) return <p className="chip my-2 h-8"><ImageOff aria-hidden="true" className="size-4" />{picture.name} is not available</p>;
  return (
    <>
      <button type="button" className="picture" onClick={() => setOpen(true)}>
        <span className="sr-only">Enlarge </span>
        <Image unoptimized src={fileUrl(workspace, picture.id, "preview")} alt={picture.name} width={picture.width} height={picture.height} />
      </button>
      <PictureDialog workspace={workspace} picture={open ? picture : null} onClose={() => setOpen(false)} />
    </>
  );
}
