import { AuthShell, productFor } from '@/components/auth/AuthShell';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { safeNextPath } from '@/lib/utils/safeNext';

const NAMES = { retail: 'Atlas Retail', enterprise: 'Atlas Enterprise' } as const;

export default function RegisterPage({
  searchParams,
}: {
  searchParams: { next?: string | string[] };
}) {
  const raw = Array.isArray(searchParams.next) ? searchParams.next[0] : searchParams.next;
  const next = safeNextPath(raw, '/dashboard');
  const product = raw ? productFor(next) : null;
  return (
    <AuthShell product={product}>
      <RegisterForm next={next} productName={product ? NAMES[product] : null} />
    </AuthShell>
  );
}
