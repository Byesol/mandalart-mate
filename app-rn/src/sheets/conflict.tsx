import {Button, T} from '../ui/kit';
import {Sheet, sheet} from '../ui/sheet';
import {color} from '../ui/theme';

export function askConflict(switched: boolean): Promise<'remote' | 'device' | null> {
  return new Promise(resolve => {
    // Resolving first makes the null from closing the sheet a no-op.
    const pick = (choice: 'remote' | 'device') => () => { resolve(choice); sheet.close(); };
    sheet.open(
      <Sheet title="만다라트를 어떻게 할까요?" subtitle={switched ? '다른 계정으로 로그인했어요.' : '이 계정의 클라우드에 이미 만다라트가 저장되어 있어요.'}>
        <T size={14.5} c={color.muted} style={{lineHeight: 23, marginBottom: 12}}>{switched ? '이 기기에 이전 계정에 아직 저장되지 않은 변경이 있어요. 남기려면 창을 닫고 이전 계정으로 다시 로그인하세요.' :
          '이 기기의 만다라트와 클라우드의 만다라트 중 하나를 고르세요. 고르지 않은 쪽은 덮어써져요.'}</T>
        <Button kind="primary" label={switched ? '저장 안 된 변경은 버리고 이 계정 열기' : '클라우드 만다라트 불러오기'} onPress={pick('remote')} />
        <Button label={switched ? '이 기기 만다라트를 이 계정에 저장' : '이 기기 만다라트로 덮어쓰기'} onPress={pick('device')} style={{marginTop: 8}} />
      </Sheet>, () => resolve(null));
  });
}
