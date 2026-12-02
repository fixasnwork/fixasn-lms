'use client';

import { SocialIcon } from 'react-social-icons/component';
import 'react-social-icons/whatsapp';
import 'react-social-icons/telegram';

export default function GroupSocialIcon({ network, size = 24 }: { network: 'whatsapp' | 'telegram'; size?: number }) {
  return <SocialIcon as="span" network={network} bgColor="transparent" fgColor={network === 'whatsapp' ? '#25D366' : '#229ED9'} aria-hidden="true" className="shrink-0 [&_svg]:size-full!" style={{ width: size, height: size }} />;
}
