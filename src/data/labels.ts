export type LabelOrientation = 'P' | 'L';

export interface LabelSpec {
  id: string;
  orientation: LabelOrientation;
}

const RAW_LABELS =
  'basic-1:P basic-2:P basic-3:P basic-4:L basic-5:P design-1:L design-10:L design-11:L design-12:L design-13:L design-14:P design-15:L design-16:P design-17:L design-18:L design-19:L design-2:L design-20:L design-21:P design-22:P design-3:L design-4:L design-5:L design-6:L design-7:L design-8:L design-9:L emura-1:P emura-2:P gallus-1:P gallus-2:L gold-1:P historical-1:L leona-1:L leona-2:L leona-3:L misc-1:L mura-1:L mura-2:L mura-3:L mura-4:L muralist-1:P muralist-2:P muralist-3:P muramura-1:P muramura-10:P muramura-11:L muramura-12:L muramura-2:L muramura-3:L muramura-4:P muramura-5:P muramura-6:P muramura-7:P muramura-8:P muramura-9:P nolabel-1:P old-1:P romb-1:P tovarna-1:P';

export const ARCHIVE_LABELS: readonly LabelSpec[] = RAW_LABELS.split(' ').map((entry) => {
  const [id, orientation] = entry.split(':') as [string, LabelOrientation];
  return { id, orientation };
});
