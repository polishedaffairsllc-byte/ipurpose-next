import type { ReactNode } from 'react';
import Link from 'next/link';
import styles from './PrivacyLayout.module.css';

// Both URLs are opened directly by Compass. Keep these documents usable on
// their own, without the website's account controls or product navigation.
export default function PrivacyLayout({ children, current }: {
  children: ReactNode;
  current: 'privacy' | 'ai-data-sharing';
}) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span>iPurpose Compass</span>
        <nav aria-label="Privacy and AI">
          <Link href="/privacy" aria-current={current === 'privacy' ? 'page' : undefined}>Privacy Policy</Link>
          <Link href="/ai-data-sharing" aria-current={current === 'ai-data-sharing' ? 'page' : undefined}>AI Data Sharing</Link>
        </nav>
      </header>
      <main>{children}</main>
      <footer className={styles.footer}>
        <h2>Account help</h2>
        <p>To delete your account in Compass, open <strong>Account</strong> and select <strong>Delete account</strong>.</p>
        <p>If you can’t sign in, email <a href="mailto:info@ipurposesoul.com">info@ipurposesoul.com</a> from the address you used to register. Please keep your password private.</p>
        <a href="mailto:support@ipurposesoul.com">Contact support</a>
      </footer>
    </div>
  );
}
