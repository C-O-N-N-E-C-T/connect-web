import { ProfileIcon } from './icons';

const ICON_SIZE = { xs: 16, sm: 20, lg: 36 } as const;

/**
 * Navy circle with the profile silhouette (mobile: profile screen / role header). Decorative: the
 * name next to it carries the meaning.
 */
export function ProfileAvatar({ size = 'sm' }: { size?: keyof typeof ICON_SIZE }) {
  return (
    <span className={`profile-avatar profile-avatar-${size}`} aria-hidden="true">
      <ProfileIcon size={ICON_SIZE[size]} />
    </span>
  );
}
