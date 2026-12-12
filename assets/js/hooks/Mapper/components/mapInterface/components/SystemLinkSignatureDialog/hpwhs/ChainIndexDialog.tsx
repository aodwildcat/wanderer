// hpwhs fork: asks for the last number of a hole's chain index after you pick the signature.
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { useState } from 'react';

import { WdButton } from '@/hooks/Mapper/components/ui-kit';
import { ChainPrompt } from './chainIndexPrompt';

type Props = {
  prompt: ChainPrompt;
  signatureId: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
};

export const ChainIndexDialog = ({ prompt, signatureId, onConfirm, onCancel }: Props) => {
  const [value, setValue] = useState(String(prompt.suggested));
  const valid = /^\d+$/.test(value);
  const clash = valid && prompt.taken.includes(Number(value));

  const submit = () => {
    if (valid) onConfirm(value);
  };

  return (
    <Dialog header={`Chain number for ${signatureId}`} visible draggable style={{ width: '340px' }} onHide={onCancel}>
      <form
        className="flex flex-col gap-3"
        onSubmit={e => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex items-center gap-1 text-lg">
          {prompt.prefix && <span className="text-stone-400">{prompt.prefix}</span>}
          <InputText
            autoFocus
            value={value}
            inputMode="numeric"
            className="w-24"
            onFocus={e => e.target.select()}
            onChange={e => setValue(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <div className="text-xs text-stone-400">
          This hole will be <b className="text-stone-200">{prompt.prefix + (value || '?')}</b>.
          {clash && <span className="text-orange-400"> Another hole in this system already uses {value}.</span>}
        </div>
        <div className="flex justify-end gap-2">
          <WdButton outlined size="small" severity="secondary" label="Back" onClick={onCancel} />
          <WdButton type="submit" outlined size="small" label="Set" disabled={!valid} />
        </div>
      </form>
    </Dialog>
  );
};
