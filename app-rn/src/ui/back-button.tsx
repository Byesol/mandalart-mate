import {useRouter} from 'expo-router';
import {Button} from './kit';

export function BackButton({label, to}: {label: string; to: '/areas' | '/mates'}) {
  const router = useRouter();
  return <Button icon="back" label={label} onPress={() => (router.canGoBack() ? router.back() : router.replace(to))}
    style={{alignSelf: 'flex-start', paddingLeft: 9, marginBottom: 12}} />;
}
