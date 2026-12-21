import type { OverlappedStage } from '@/api/http';
import { addDays, formatPastDay, inMexicoCity } from '@/dates';

export interface OverlapMessage {
  /** The field the sentence goes under. */
  field: 'startsOn' | 'endsOn';
  text: string;
  /** Only an open stage that started before can be ended the day before the new one: "Terminarla el …". */
  canClose: boolean;
  closeText?: string;
}

/** "27" when it is in the month of `next to`, or the whole day, with its year when it is not this year. */
function nearDay(day: string, nextTo: string, today: string): string {
  return day.slice(0, 7) === nextTo.slice(0, 7) ? String(Number(day.slice(8))) : formatPastDay(day, today);
}

/**
 * The sentence for a stage that would overlap `other`, which the API names in STAGE_OVERLAP (design 8.4).
 * `startsOn` is the start of the stage that was sent.
 */
export function overlapMessage(
  other: OverlappedStage,
  startsOn: string,
  today = inMexicoCity(new Date()).day,
): OverlapMessage {
  const day = (date: string) => formatPastDay(date, today);
  if (other.startsOn > startsOn) {
    const before = addDays(other.startsOn, -1);
    return {
      field: 'endsOn',
      text: `Se encima con ${other.name}, que empieza el ${day(other.startsOn)}. Termina el ${nearDay(before, other.startsOn, today)} o antes.`,
      canClose: false,
    };
  }
  if (other.endsOn !== null) {
    const after = addDays(other.endsOn, 1);
    return {
      field: 'startsOn',
      text: `Se encima con ${other.name}, que termina el ${day(other.endsOn)}. Empieza el ${nearDay(after, other.endsOn, today)} o después.`,
      canClose: false,
    };
  }
  if (other.startsOn === startsOn) {
    return { field: 'startsOn', text: `${other.name} empieza ese mismo día. Elige otro inicio.`, canClose: false };
  }
  return {
    field: 'startsOn',
    text: `${other.name} sigue abierta desde el ${day(other.startsOn)}.`,
    canClose: true,
    closeText: `Terminarla el ${day(addDays(startsOn, -1))}`,
  };
}
