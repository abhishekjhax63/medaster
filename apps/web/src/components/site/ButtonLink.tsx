import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import {
  ButtonOverlays,
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from '@medaster/design-system';

export interface ButtonLinkProps extends Omit<ComponentProps<typeof Link>, 'className'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  plain?: boolean;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Anchor variant of the global premium button. Renders a Next `<Link>` with the
 * exact same surface classes + gloss/sweep overlays as `<Button>`, so every CTA
 * across MEDASTER stays visually consistent.
 */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  plain,
  fullWidth,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link
      className={buttonClasses({ variant, size, plain, fullWidth, className })}
      {...rest}
    >
      <ButtonOverlays variant={variant} plain={plain} />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </Link>
  );
}
