interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'small' | 'medium' | 'large';
}

export function Avatar({ name, src, size = 'medium' }: AvatarProps) {
  return (
    <span className={`avatar avatar_${size}`} aria-hidden="true">
      {src ? <img src={src} alt="" /> : name.trim().slice(0, 1).toUpperCase() || '?'}
    </span>
  );
}
