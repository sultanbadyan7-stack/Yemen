import { AlertCircle, CheckCircle2, Clock, Info } from 'lucide-react';

interface StatusLabelProps {
  label: string;
  tone: 'neutral' | 'gold' | 'success' | 'error';
}

export function StatusLabel({ label, tone }: StatusLabelProps) {
  const styles: Record<StatusLabelProps['tone'], string> = {
    neutral: 'bg-[#F7F4EF] text-[#171717] border-[#171717]/15',
    gold: 'bg-[#C5A46D]/12 text-[#7A5E2E] border-[#C5A46D]/40',
    success: 'bg-[#25834B]/10 text-[#25834B] border-[#25834B]/30',
    error: 'bg-[#C83C3C]/10 text-[#C83C3C] border-[#C83C3C]/30',
  };

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'error'
        ? AlertCircle
        : tone === 'gold'
          ? Clock
          : Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-[10px] border whitespace-nowrap ${styles[tone]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
