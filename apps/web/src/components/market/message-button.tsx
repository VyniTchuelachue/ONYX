'use client';

import { useRouter } from 'next/navigation';
import { usePathname } from '@/lib/pathname';
import { MessageSquareText } from 'lucide-react';
import type { ConversationTarget } from '@onyx/core/backend';
import { useI18n } from '@/lib/i18n';
import { useAction } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { Button, type ButtonSize, type ButtonVariant } from '../ui/button';

/** Opens the conversation with someone, creating it the first time. */
export function MessageButton({
  target,
  label,
  size = 'md',
  variant = 'secondary',
  base = '/messages',
  className,
}: {
  target: ConversationTarget;
  label?: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
  /** Where conversations live: `/messages`, or `/pro/messages` on the professional side. */
  base?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const { session } = useSession();
  const open = useAction((b, x: ConversationTarget) => b.messages.open(x));
  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={className}
      loading={open.isPending}
      icon={<MessageSquareText className="size-4" aria-hidden="true" />}
      onClick={() =>
        session ? open.mutate(target, { onSuccess: (id) => router.push(`${base}/${id}`) }) : router.push(`/auth/sign-in?next=${encodeURIComponent(pathname)}`)
      }
    >
      {label ?? t('messages.contact')}
    </Button>
  );
}
