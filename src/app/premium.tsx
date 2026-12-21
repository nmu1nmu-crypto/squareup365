import { router } from 'expo-router';
import { Button, Card, Screen, T } from '@/components/ui';

/**
 * Paywall shell. Nothing links here while PREMIUM.enabled is false in src/lib/premium.ts.
 * Prices and the purchase button go here once they are decided.
 */
export default function Premium() {
  return (
    <Screen>
      <Card tinted>
        <T v="title" header>This exercise is part of Premium</T>
        <T>Premium isn’t on sale yet. The free exercises, logging and stats stay available.</T>
        <Button kind="quiet" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/exercises'))} />
      </Card>
    </Screen>
  );
}
