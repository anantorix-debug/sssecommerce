import type { Db } from '../prisma/prisma.service';

/** What a product must have before it can go live. Shared by the product editor and bulk actions. */
export interface PublishInput {
  description: string;
  variants: { active: boolean }[];
  media: { mediaId: string; role: string }[];
}

export async function publishProblems(db: Db, p: PublishInput): Promise<string[]> {
  const problems: string[] = [];
  if (p.description.length < 40) problems.push('Write a description of at least 40 characters.');
  if (!p.variants.some((v) => v.active)) problems.push('At least one variant must be active.');
  const images = p.media.filter((m) => ['GALLERY', 'LIFESTYLE', 'DETAIL', 'DIMENSION'].includes(m.role));
  if (!images.length) problems.push('Add at least one image.');
  const assets = p.media.length ? await db.mediaAsset.findMany({ where: { id: { in: p.media.map((m) => m.mediaId) } } }) : [];
  if (assets.some((a) => a.kind === 'IMAGE' && !a.altText?.trim())) problems.push('Every image needs alt text before publishing.');
  if (p.media.some((m) => m.role === 'MODEL_3D') && !p.media.some((m) => m.role === 'MODEL_POSTER')) problems.push('Add a poster image for the 3D model.');
  return problems;
}
