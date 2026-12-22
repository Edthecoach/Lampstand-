import { AuthProvider } from './core/firebase/auth';
import { VaultProvider } from './core/privacy/VaultContext';
import { SubscriptionProvider } from './core/billing/SubscriptionContext';
import { PaywallSheet } from './core/billing/PaywallSheet';
import { ErrorBoundary } from './core/ui/ErrorBoundary';
import { AppShell } from './app/AppShell';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <VaultProvider>
          <SubscriptionProvider>
            <AppShell />
            <PaywallSheet />
          </SubscriptionProvider>
        </VaultProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
