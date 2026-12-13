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
        className={`${SIZE_CLASSES[size]} shrink-0 rounded-full object-cover ring-2 ring-[#F5E1DA] bg-[#FFF5F2]`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${SIZE_CLASSES[size]} ${getAvatarTone(seed || name)} shrink-0 rounded-full flex items-center justify-center font-cute font-bold tracking-tight ring-2 ring-white shadow-xs`}
    >
      {getInitials(name)}
    </div>
  );
}
