import { Card, Columns, Screen, T } from '@/components/ui';
import legal from '@/data/legal.json';

/** The words are in `src/data/legal.json`, shared with the website. Have a lawyer check them before the public launch. */
export default function Legal() {
  const block = (title: string, list: string[][]) => (
    <Card>
      <T v="heading" header>{title}</T>
      {list.map(([name, text]) => (
        <T key={name}><T v="strong">{name}. </T>{text}</T>
      ))}
    </Card>
  );
  return (
    <Screen>
      <Columns>
        {block('Privacy', legal.privacy)}
        {block('Terms', legal.terms)}
      </Columns>
      <T v="small" tone="muted">Last updated {legal.updated}.</T>
    </Screen>
  );
}
