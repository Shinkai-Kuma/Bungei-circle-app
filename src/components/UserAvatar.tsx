import { useState } from 'react';
import { getAvatarTone, getInitials } from '../lib/formatters';

interface UserAvatarProps {
  name: string;
  pictureUrl?: string | null;
  seed?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
};

export function UserAvatar({
  name,
  pictureUrl,
  seed,
  size = 'md',
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (pictureUrl && !imgFailed) {
    return (
      <img
        src={pictureUrl}
        alt={`${name}のアイコン`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${SIZE_CLASSES[size]} shrink-0 rounded-full object-cover ring-1 ring-slate-200 bg-slate-100`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${SIZE_CLASSES[size]} ${getAvatarTone(seed || name)} shrink-0 rounded-full flex items-center justify-center font-semibold tracking-tight ring-1 ring-black/5`}
    >
      {getInitials(name)}
    </div>
  );
}
