import {
  AVATAR_BACKGROUND_COLORS,
  AVATAR_HAIR_COLOR_VALUES,
  AVATAR_SHIRT_COLORS,
  AVATAR_SKIN_COLORS,
  resolveAvatarConfig,
  type AvatarConfig,
  type AvatarExpression,
  type AvatarHairStyle,
} from '@/lib/avatar-config';

type UserAvatarProps = {
  config?: string | AvatarConfig | null;
  seed?: string | null;
  size?: number;
  title?: string;
  className?: string;
};

function resolveConfig(config: UserAvatarProps['config'], seed?: string | null): AvatarConfig {
  if (config && typeof config === 'object') {
    return config;
  }
  return resolveAvatarConfig(config, seed);
}

function HairBack({ style, color }: { style: AvatarHairStyle; color: string }) {
  if (style === 'none' || style === 'spiky' || style === 'short' || style === 'parted') {
    return null;
  }

  if (style === 'bob') {
    return (
      <path
        d="M28 62c0-22 14-36 32-36s32 14 32 36v18c0 8-6 12-12 10-4 8-12 12-20 12s-16-4-20-12c-6 2-12-2-12-10V62z"
        fill={color}
      />
    );
  }

  if (style === 'curly') {
    return (
      <g fill={color}>
        <circle cx="38" cy="48" r="14" />
        <circle cx="60" cy="38" r="16" />
        <circle cx="82" cy="48" r="14" />
        <circle cx="34" cy="64" r="12" />
        <circle cx="86" cy="64" r="12" />
      </g>
    );
  }

  if (style === 'ponytail') {
    return (
      <g fill={color}>
        <ellipse cx="60" cy="46" rx="30" ry="24" />
        <path d="M86 52c10 4 16 16 14 28-6-2-12-8-16-16-2 8-2 16 2 24-10-4-16-16-14-28 2-6 8-10 14-8z" />
      </g>
    );
  }

  if (style === 'bun') {
    return (
      <g fill={color}>
        <ellipse cx="60" cy="48" rx="30" ry="24" />
        <circle cx="60" cy="24" r="12" />
      </g>
    );
  }

  return <ellipse cx="60" cy="50" rx="32" ry="26" fill={color} />;
}

function HairFront({ style, color }: { style: AvatarHairStyle; color: string }) {
  if (style === 'none') return null;

  if (style === 'short') {
    return (
      <path
        d="M30 58c2-20 14-32 30-32s28 12 30 32c-6-10-14-16-30-16S36 48 30 58z"
        fill={color}
      />
    );
  }

  if (style === 'parted') {
    return (
      <g fill={color}>
        <path d="M30 60c2-22 16-34 30-34 2 10-2 18-8 24-8-2-16 2-22 10z" />
        <path d="M90 60c-2-22-16-34-30-34-1 12 4 20 10 24 8-2 14 2 20 10z" />
      </g>
    );
  }

  if (style === 'spiky') {
    return (
      <path
        d="M32 62 38 34l8 16 8-22 8 20 8-18 8 18 8-14 6 28c-8-10-18-16-30-16s-22 6-30 16z"
        fill={color}
      />
    );
  }

  if (style === 'curly') {
    return (
      <g fill={color}>
        <circle cx="42" cy="46" r="10" />
        <circle cx="60" cy="40" r="12" />
        <circle cx="78" cy="46" r="10" />
      </g>
    );
  }

  if (style === 'bob') {
    return <path d="M32 58c4-16 14-24 28-24s24 8 28 24c-8-8-16-12-28-12s-20 4-28 12z" fill={color} />;
  }

  return <path d="M32 56c4-16 14-24 28-24s24 8 28 24c-8-8-16-12-28-12s-20 4-28 12z" fill={color} />;
}

function Face({ expression }: { expression: AvatarExpression }) {
  const eyeY = 62;
  const blush = (
    <g fill="#F4A3A0" opacity="0.7">
      <ellipse cx="42" cy="72" rx="6" ry="3.2" />
      <ellipse cx="78" cy="72" rx="6" ry="3.2" />
    </g>
  );

  if (expression === 'wink') {
    return (
      <g>
        {blush}
        <circle cx="46" cy={eyeY} r="3.4" fill="#2B2B2B" />
        <path d="M70 62c3 2 8 2 11 0" stroke="#2B2B2B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M50 80c4 6 16 6 20 0" stroke="#C45C4A" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </g>
    );
  }

  if (expression === 'star') {
    return (
      <g>
        {blush}
        <path d="M46 56.5 47.4 60h3.6l-2.9 2.2 1.1 3.5L46 63.6l-3.2 2.1 1.1-3.5L41 60h3.6z" fill="#F5C542" />
        <path d="M74 56.5 75.4 60H79l-2.9 2.2 1.1 3.5L74 63.6l-3.2 2.1 1.1-3.5L69 60h3.6z" fill="#F5C542" />
        <path d="M50 80c4 6 16 6 20 0" stroke="#C45C4A" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </g>
    );
  }

  if (expression === 'cool') {
    return (
      <g>
        <path d="M40 58h16" stroke="#2B2B2B" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M64 58h16" stroke="#2B2B2B" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="46" cy={eyeY} r="3.2" fill="#2B2B2B" />
        <circle cx="74" cy={eyeY} r="3.2" fill="#2B2B2B" />
        <path d="M52 81c5 3 11 3 16 0" stroke="#C45C4A" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </g>
    );
  }

  if (expression === 'cheeky') {
    return (
      <g>
        {blush}
        <circle cx="46" cy={eyeY} r="3.4" fill="#2B2B2B" />
        <circle cx="74" cy={eyeY} r="3.4" fill="#2B2B2B" />
        <path d="M50 79c5 7 16 6 20-1" stroke="#C45C4A" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <ellipse cx="66" cy="84" rx="3.4" ry="2.4" fill="#E56B7A" />
      </g>
    );
  }

  if (expression === 'smile') {
    return (
      <g>
        {blush}
        <circle cx="46" cy={eyeY} r="3.4" fill="#2B2B2B" />
        <circle cx="74" cy={eyeY} r="3.4" fill="#2B2B2B" />
        <path d="M51 80c4 4 14 4 18 0" stroke="#C45C4A" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </g>
    );
  }

  return (
    <g>
      {blush}
      <circle cx="46" cy={eyeY} r="3.6" fill="#2B2B2B" />
      <circle cx="74" cy={eyeY} r="3.6" fill="#2B2B2B" />
      <circle cx="47.2" cy="60.8" r="1.1" fill="#FFFFFF" />
      <circle cx="75.2" cy="60.8" r="1.1" fill="#FFFFFF" />
      <path d="M48 78c5 8 19 8 24 0" stroke="#C45C4A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </g>
  );
}

function Accessory({ accessory }: { accessory: AvatarConfig['accessory'] }) {
  if (accessory === 'glasses') {
    return (
      <g fill="none" stroke="#3A3A3A" strokeWidth="2.2">
        <circle cx="46" cy="62" r="8" />
        <circle cx="74" cy="62" r="8" />
        <path d="M54 62h12" />
      </g>
    );
  }

  if (accessory === 'sunglasses') {
    return (
      <g>
        <rect x="36" y="56" width="20" height="12" rx="4" fill="#2B2B2B" />
        <rect x="64" y="56" width="20" height="12" rx="4" fill="#2B2B2B" />
        <path d="M56 61h8" stroke="#2B2B2B" strokeWidth="2.2" />
      </g>
    );
  }

  if (accessory === 'crown') {
    return (
      <path
        d="M38 40 46 28l8 10 6-14 6 14 8-10 8 12v6H38z"
        fill="#F5C542"
        stroke="#D4A017"
        strokeWidth="1.4"
      />
    );
  }

  if (accessory === 'bow') {
    return (
      <g fill="#E56B8A">
        <path d="M78 34c8-6 16-2 16 4s-8 8-16 2z" />
        <path d="M78 34c-8-6-16-2-16 4s8 8 16 2z" />
        <circle cx="78" cy="36" r="3.2" fill="#C4456A" />
      </g>
    );
  }

  if (accessory === 'headphones') {
    return (
      <g>
        <path d="M32 62c0-18 12-30 28-30s28 12 28 30" fill="none" stroke="#3A3A3A" strokeWidth="4" />
        <rect x="26" y="58" width="10" height="16" rx="4" fill="#4C9BE8" />
        <rect x="84" y="58" width="10" height="16" rx="4" fill="#4C9BE8" />
      </g>
    );
  }

  if (accessory === 'cap') {
    return (
      <g>
        <path d="M30 52c4-16 16-24 30-24s26 8 30 24H30z" fill="#2C4A7C" />
        <path d="M28 52h70c-2 6-10 8-18 6H36c-6 1-10-2-8-6z" fill="#1F355C" />
      </g>
    );
  }

  return null;
}

export default function UserAvatar({
  config,
  seed,
  size = 48,
  title,
  className,
}: UserAvatarProps) {
  const avatar = resolveConfig(config, seed);
  const background = AVATAR_BACKGROUND_COLORS[avatar.background];
  const skin = AVATAR_SKIN_COLORS[avatar.skin];
  const hair = AVATAR_HAIR_COLOR_VALUES[avatar.hairColor];
  const shirt = AVATAR_SHIRT_COLORS[avatar.shirt];

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      <circle cx="60" cy="60" r="60" fill={background} />
      <ellipse cx="60" cy="112" rx="34" ry="22" fill={shirt} />
      <rect x="52" y="84" width="16" height="14" rx="6" fill={skin} />
      <HairBack style={avatar.hair} color={hair} />
      <circle cx="36" cy="64" r="7" fill={skin} />
      <circle cx="84" cy="64" r="7" fill={skin} />
      <circle cx="60" cy="62" r="28" fill={skin} />
      <HairFront style={avatar.hair} color={hair} />
      <Face expression={avatar.expression} />
      <Accessory accessory={avatar.accessory} />
    </svg>
  );
}
