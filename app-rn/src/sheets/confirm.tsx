import {useState} from 'react';
import {Button, ErrorText, T} from '../ui/kit';
import {Sheet, sheet} from '../ui/sheet';
import {color} from '../ui/theme';
import {toast} from '../ui/toast';

type Options = {title: string; copy: string; label: string; run: () => Promise<unknown>; done?: string; back?: () => void};
export const openConfirm = (options: Options) => sheet.open(<Confirm {...options} />);

function Confirm({title, copy, label, run, done, back}: Options) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function confirm() {
    setBusy(true);
    setError('');
    sheet.lock(true);
    try {
      await run();
      sheet.close();
      if (done) toast(done);
    } catch (reason: any) {
      setError(/[가-힣]/.test(reason?.message ?? '') ? reason.message : '변경사항을 저장하지 못했어요. 다시 시도해 주세요.');
      setBusy(false);
      sheet.lock(false);
    }
  }
  return (
    <Sheet title={title} footer={<>
      <Button label="취소" disabled={busy} onPress={back ?? sheet.close} />
      <Button label={label} kind="danger" disabled={busy} onPress={confirm} />
    </>}>
      <T size={14.5} c={color.muted} style={{lineHeight: 23}}>{copy}</T>
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}
