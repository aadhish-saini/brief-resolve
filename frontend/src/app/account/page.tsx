import { redirect } from 'next/navigation';

export default function AccountPage() {
  redirect('/reset-password?mode=change');
}
