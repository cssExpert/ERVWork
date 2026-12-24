"use client";

import { useState } from "react";
import { toast } from "sonner";
import { MAX_FILE_BYTES } from "@ervwork/validation";
import { useRefreshWork } from "./data";

export interface Uploaded { id: string; name: string; image: boolean; width: number | null; height: number | null }

export const tooLarge = (file: File) => `${file.name} is larger than ${MAX_FILE_BYTES / 1_048_576} MB`;

export function uploadFile(workspace: string, issue: string, file: File, options: { id?: string; onProgress?: (share: number) => void } = {}): Promise<Uploaded> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_FILE_BYTES) return reject(new Error(tooLarge(file)));
    const request = new XMLHttpRequest(); // fetch cannot report upload progress
    request.open("POST", `/api/internal/files?${new URLSearchParams({ workspace, issue, name: file.name, ...(options.id && { id: options.id }) })}`);
    request.responseType = "json";
    request.upload.onprogress = (event) => options.onProgress?.(event.loaded / event.total);
    request.onerror = () => reject(new Error(`${file.name} could not be uploaded. Try again.`));
    request.onload = () => (request.status === 201 ? resolve(request.response) : reject(new Error(request.response?.error?.message ?? `${file.name} could not be uploaded`)));
    request.send(file);
  });
}

export interface Upload { key: string; name: string; share: number }

/** Uploads one file after another and shows how far each one is. */
export function useUploads(workspace: string, issue: string) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const refresh = useRefreshWork();
  const add = async (files: File[]): Promise<Uploaded[]> => {
    const queue = files.map((file) => ({ file, key: crypto.randomUUID() }));
    setUploads((now) => [...now, ...queue.map(({ file, key }) => ({ key, name: file.name, share: 0 }))]);
    const done: Uploaded[] = [];
    for (const { file, key } of queue) {
      try {
        done.push(await uploadFile(workspace, issue, file, { onProgress: (share) => setUploads((now) => now.map((u) => (u.key === key ? { ...u, share } : u))) }));
      } catch (error) {
        toast.error((error as Error).message);
      }
      setUploads((now) => now.filter((u) => u.key !== key));
      refresh();
    }
    return done;
  };
  return { uploads, add };
}
