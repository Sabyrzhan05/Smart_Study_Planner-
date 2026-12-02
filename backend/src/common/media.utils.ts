export type MediaKind = 'avatar' | 'cover';

export function mediaUrl(userId: number, kind: MediaKind, media: { kind: string; updatedAt: Date }[] = []): string | null {
  const item = media.find((m) => m.kind === kind);
  return item ? `/profile/media/${userId}/${kind}?v=${item.updatedAt.getTime()}` : null;
}
